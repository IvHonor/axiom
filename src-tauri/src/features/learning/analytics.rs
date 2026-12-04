//! A week or month of learning for the Analytics view: time studied, on
//! which skills, and the chapters finished.

use std::collections::{BTreeSet, HashMap};

use sea_orm::prelude::Date;
use sea_orm::{ColumnTrait, DatabaseConnection, QueryFilter};
use serde::Serialize;

use super::entities::{session, unit};
use super::service::{sessions, skills, sources, units};
use crate::error::Result;
use crate::features::period::{Compare, Headline, Period, local_day};
use crate::playground::DayCounts;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningAnalytics {
    /// Minutes studied.
    pub headline: Headline,
    pub units_done: Compare,
    pub study_days: Compare,
    /// Skills studied or progressed in the period, most time first.
    pub skills: Vec<SkillTime>,
    pub days: Vec<LearningDay>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillTime {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub color: String,
    pub minutes: i32,
    pub units_done: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningDay {
    pub day: Date,
    /// Minutes on each skill, in the order of `skills`.
    pub minutes: Vec<i32>,
    pub units_done: usize,
}

pub async fn report(db: &DatabaseConnection, period: Period) -> Result<LearningAnalytics> {
    let skill_of: HashMap<String, String> = sources().all(db).await?.into_iter().map(|s| (s.id, s.skill_id)).collect();
    let studied: Vec<(session::Model, &str)> = sessions()
        .filter(session::Column::Day.gte(period.trend_start()))
        .filter(session::Column::Day.lt(period.end))
        .all(db)
        .await?
        .into_iter()
        .filter_map(|s| {
            let skill = skill_of.get(&s.source_id)?.as_str();
            Some((s, skill))
        })
        .collect();
    let finished: Vec<(unit::Model, &str)> = units()
        .filter(unit::Column::DoneOn.gte(period.trend_start()))
        .filter(unit::Column::DoneOn.lt(period.end))
        .all(db)
        .await?
        .into_iter()
        .filter_map(|u| {
            let skill = skill_of.get(&u.source_id)?.as_str();
            Some((u, skill))
        })
        .collect();
    let studied_within = |from: Date, to: Date| studied.iter().filter(move |(s, _)| s.day >= from && s.day < to);
    let done_within = |from: Date, to: Date| finished.iter().filter(move |(u, _)| u.done_on.is_some_and(|d| d >= from && d < to));

    let mut time: HashMap<&str, (i32, usize)> = HashMap::new();
    for (s, skill) in studied_within(period.start, period.end) {
        time.entry(skill).or_default().0 += s.minutes;
    }
    for (_, skill) in done_within(period.start, period.end) {
        time.entry(skill).or_default().1 += 1;
    }
    let mut by_skill: Vec<SkillTime> = skills()
        .all(db)
        .await?
        .into_iter()
        .filter_map(|sk| {
            let (minutes, units_done) = *time.get(sk.id.as_str())?;
            Some(SkillTime { id: sk.id, name: sk.name, icon: sk.icon, color: sk.color, minutes, units_done })
        })
        .collect();
    by_skill.sort_by(|a, b| b.minutes.cmp(&a.minutes).then(b.units_done.cmp(&a.units_done)).then_with(|| a.name.cmp(&b.name)));

    Ok(LearningAnalytics {
        headline: period.headline(|from, to| Some(studied_within(from, to).map(|(s, _)| s.minutes as f64).sum())),
        units_done: period.compare(|from, to| Some(done_within(from, to).count() as f64)),
        study_days: period.compare(|from, to| Some(studied_within(from, to).map(|(s, _)| s.day).collect::<BTreeSet<_>>().len() as f64)),
        days: period.daily(|d| LearningDay {
            day: d,
            minutes: by_skill.iter().map(|sk| studied.iter().filter(|(s, skill)| s.day == d && *skill == sk.id).map(|(s, _)| s.minutes).sum()).collect(),
            units_done: finished.iter().filter(|(u, _)| u.done_on == Some(d)).count(),
        }),
        skills: by_skill,
    })
}


/// Every day's minutes studied and chapters done, for the Playground (`crate::playground`).
pub async fn playground_days(db: &DatabaseConnection) -> Result<Vec<(&'static str, DayCounts)>> {
    let mut minutes = DayCounts::new();
    for s in sessions().all(db).await?.into_iter().filter(|s| s.minutes > 0) {
        *minutes.entry(s.day).or_default() += i64::from(s.minutes);
    }
    let mut done = DayCounts::new();
    for day in units().filter(unit::Column::DoneOn.is_not_null()).all(db).await?.into_iter().filter_map(|u| u.done_on) {
        *done.entry(day).or_default() += 1;
    }
    Ok(vec![("learning.minutes", minutes), ("learning.units", done)])
}

/// A skill counts towards Polymath once it's had this many minutes.
const POLYMATH_MINUTES: i64 = 60;

/// Days counted for achievements alone: not Playground metrics, and they don't
/// make a day "active". The web works out the same from its synced rows
/// (`src/web/commands/learningDays.ts`).
pub async fn achievement_days(db: &DatabaseConnection) -> Result<Vec<(&'static str, DayCounts)>> {
    let library = sources().all(db).await?;
    let (mut finished, mut early) = (DayCounts::new(), DayCounts::new());
    for s in &library {
        let Some(day) = s.finished_on else { continue };
        *finished.entry(day).or_default() += 1;
        if s.finish_by.is_some_and(|by| day <= by) {
            *early.entry(day).or_default() += 1;
        }
    }

    let (mut learnt, mut noted) = (DayCounts::new(), DayCounts::new());
    for u in units().all(db).await? {
        if let Some(day) = u.learnt_on {
            *learnt.entry(day).or_default() += 1;
        }
        if !u.notes.trim().is_empty() {
            *noted.entry(u.done_on.unwrap_or_else(|| local_day(u.updated_at))).or_default() += 1;
        }
    }

    // The day each skill reached an hour, counting the time on all its sources.
    let skill_of: HashMap<&str, &str> = library.iter().map(|s| (s.id.as_str(), s.skill_id.as_str())).collect();
    let mut logged = sessions().all(db).await?;
    logged.sort_by_key(|s| s.day);
    let mut so_far: HashMap<&str, i64> = HashMap::new();
    let mut skills_hour = DayCounts::new();
    for s in &logged {
        let Some(skill) = skill_of.get(s.source_id.as_str()) else { continue };
        let minutes = so_far.entry(skill).or_default();
        let before = *minutes;
        *minutes += i64::from(s.minutes.max(0));
        if before < POLYMATH_MINUTES && *minutes >= POLYMATH_MINUTES {
            *skills_hour.entry(s.day).or_default() += 1;
        }
    }

    Ok(vec![
        ("learning.finished", finished),
        ("learning.early", early),
        ("learning.learnt", learnt),
        ("learning.noted", noted),
        ("learning.skills_hour", skills_hour),
    ])
}
