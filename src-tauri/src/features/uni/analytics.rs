//! A week or month of lectures for the Analytics view: what was on, how
//! much of it you went to and caught up on, by module, and how sure you
//! felt. A lecture belongs to the period its due day falls in (see `due`).

use std::collections::HashMap;

use sea_orm::prelude::Date;
use sea_orm::DatabaseConnection;
use serde::Serialize;

use super::entities::{lecture, module, term};
use super::service::{due, is_behind, lectures, modules, terms};
use crate::error::Result;
use crate::features::period::{local_day, percent, Compare, Headline, Period};
use crate::playground::DayCounts;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UniAnalytics {
    /// Of the lectures due, the share caught up on, 0 to 100.
    pub headline: Headline,
    pub due: Compare,
    /// Of the lectures due, the share gone to.
    pub attendance: Compare,
    /// Reviews done in the period (whenever the lecture was).
    pub reviewed: Compare,
    /// Behind now, across every term.
    pub behind: usize,
    pub days: Vec<UniDay>,
    pub modules: Vec<ModuleDue>,
    /// How many lectures due were rated shaky, okay and solid (1 to 3).
    pub confidence: [usize; 3],
}

/// The lectures due on a day, by where each one stands.
#[derive(Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct UniDay {
    pub day: Date,
    pub caught_up: usize,
    /// Gone to, not caught up on yet.
    pub attended: usize,
    pub behind: usize,
    pub upcoming: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModuleDue {
    pub id: String,
    pub code: String,
    pub name: String,
    pub color: String,
    pub due: usize,
    pub caught_up: usize,
}

pub async fn report(db: &DatabaseConnection, period: Period) -> Result<UniAnalytics> {
    let all_terms: HashMap<String, term::Model> = terms().all(db).await?.into_iter().map(|t| (t.id.clone(), t)).collect();
    let all_modules: Vec<module::Model> = modules().all(db).await?;
    let term_of: HashMap<&str, &term::Model> = all_modules.iter().filter_map(|m| Some((m.id.as_str(), all_terms.get(&m.term_id)?))).collect();
    // Each lecture with its term and due day; those of deleted modules go.
    let dated: Vec<(lecture::Model, &term::Model, Option<Date>)> = lectures()
        .all(db)
        .await?
        .into_iter()
        .filter_map(|l| {
            let t = *term_of.get(l.module_id.as_str())?;
            let d = due(&l, t);
            Some((l, t, d))
        })
        .collect();
    let today = period.today;
    let due_within = |from: Date, to: Date| dated.iter().filter(move |(_, _, d)| d.is_some_and(|d| d >= from && d < to)).map(|(l, _, _)| l);

    let mut days: Vec<UniDay> = period.daily(|day| UniDay { day, ..Default::default() });
    let mut by_module: HashMap<&str, (usize, usize)> = HashMap::new();
    let mut confidence = [0; 3];
    for (l, t, d) in &dated {
        let Some(d) = d.filter(|d| period.contains(*d)) else { continue };
        let slot = &mut days[(d - period.start).num_days() as usize];
        if l.caught_up_on.is_some() {
            slot.caught_up += 1;
        } else if l.attended_on.is_some() {
            slot.attended += 1;
        } else if is_behind(l, t, today) {
            slot.behind += 1;
        } else {
            slot.upcoming += 1;
        }
        let counts = by_module.entry(l.module_id.as_str()).or_default();
        counts.0 += 1;
        counts.1 += usize::from(l.caught_up_on.is_some());
        if let Some(c) = l.confidence.filter(|c| (1..=3).contains(c)) {
            confidence[c as usize - 1] += 1;
        }
    }
    let modules_due = all_modules
        .iter()
        .filter_map(|m| {
            let (due, caught_up) = *by_module.get(m.id.as_str())?;
            Some(ModuleDue { id: m.id.clone(), code: m.code.clone(), name: m.name.clone(), color: m.color.clone(), due, caught_up })
        })
        .collect();

    Ok(UniAnalytics {
        headline: period.headline(|from, to| {
            let list: Vec<_> = due_within(from, to).collect();
            percent(list.iter().filter(|l| l.caught_up_on.is_some()).count(), list.len())
        }),
        due: period.compare(|from, to| Some(due_within(from, to).count() as f64)),
        attendance: period.compare(|from, to| {
            let list: Vec<_> = due_within(from, to).collect();
            percent(list.iter().filter(|l| l.attended_on.is_some()).count(), list.len())
        }),
        reviewed: period.compare(|from, to| Some(dated.iter().filter(|(l, _, _)| l.reviewed_on.is_some_and(|d| d >= from && d < to)).count() as f64)),
        behind: dated.iter().filter(|(l, t, _)| is_behind(l, t, today)).count(),
        days,
        modules: modules_due,
        confidence,
    })
}


/// Every day's lectures caught up on, for the Playground (`crate::playground`).
pub async fn playground_days(db: &DatabaseConnection) -> Result<Vec<(&'static str, DayCounts)>> {
    let mut caught_up = DayCounts::new();
    for day in lectures().all(db).await?.into_iter().filter_map(|l| l.caught_up_on) {
        *caught_up.entry(day).or_default() += 1;
    }
    Ok(vec![("uni.caught_up", caught_up)])
}

/// How many lectures a module needs for attending all of them to count as Perfect Attendance.
pub const PERFECT_MIN_LECTURES: usize = 6;

/// For achievements alone (`crate::playground`): lectures with notes, attended (lectures,
/// and seminars, labs and tutorials), caught up on after missing them, reviewed, understood,
/// taken through every stage; weeks that ended with nothing behind (counted on their
/// Sunday, up to last week); and modules where every lecture was attended.
pub async fn achievement_days(db: &DatabaseConnection, today: Date) -> Result<Vec<(&'static str, DayCounts)>> {
    use chrono::{Datelike, Days};
    let all_terms: HashMap<String, term::Model> = terms().all(db).await?.into_iter().map(|t| (t.id.clone(), t)).collect();
    let term_of: HashMap<String, String> = modules().all(db).await?.into_iter().map(|m| (m.id, m.term_id)).collect();
    let all = lectures().all(db).await?;
    let (mut noted, mut attended, mut hands_on, mut second, mut reviewed, mut solid, mut triple) =
        (DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new());
    let mut dues: Vec<(Date, Option<Date>)> = Vec::new();
    let mut by_module: HashMap<&str, Vec<&lecture::Model>> = HashMap::new();
    for l in &all {
        let t = term_of.get(&l.module_id).and_then(|id| all_terms.get(id));
        let due = t.and_then(|t| due(l, t));
        if !l.notes.trim().is_empty() {
            *noted.entry(due.filter(|d| *d <= today).unwrap_or_else(|| local_day(l.updated_at))).or_default() += 1;
        }
        if let Some(day) = l.attended_on {
            *(if l.kind == "lecture" { &mut attended } else { &mut hands_on }).entry(day).or_default() += 1;
        }
        if let (None, Some(day)) = (l.attended_on, l.caught_up_on) {
            *second.entry(day).or_default() += 1;
        }
        if let Some(day) = l.reviewed_on {
            *reviewed.entry(day).or_default() += 1;
        }
        if l.confidence == Some(3) {
            *solid.entry(l.reviewed_on.or(l.caught_up_on).or(l.attended_on).unwrap_or_else(|| local_day(l.updated_at))).or_default() += 1;
        }
        if let (Some(a), Some(c), Some(r)) = (l.attended_on, l.caught_up_on, l.reviewed_on) {
            *triple.entry(a.max(c).max(r)).or_default() += 1;
        }
        if let Some(d) = due {
            dues.push((d, l.caught_up_on));
        }
        if l.kind == "lecture" {
            by_module.entry(l.module_id.as_str()).or_default().push(l);
        }
    }
    // Weeks (Monday to Sunday) that had something on and ended with nothing behind.
    let mut on_top = DayCounts::new();
    if let Some(first) = dues.iter().map(|(d, _)| *d).min() {
        let mut monday = first - Days::new(u64::from(first.weekday().num_days_from_monday()));
        while let Some(sunday) = monday.checked_add_days(Days::new(6)).filter(|s| *s < today) {
            let had = dues.iter().any(|(d, _)| *d >= monday && *d <= sunday);
            let behind = dues.iter().any(|(d, done)| *d <= sunday && done.is_none_or(|c| c > sunday));
            if had && !behind {
                *on_top.entry(sunday).or_default() += 1;
            }
            monday = monday + Days::new(7);
        }
    }
    let mut perfect = DayCounts::new();
    for list in by_module.values() {
        if list.len() >= PERFECT_MIN_LECTURES && list.iter().all(|l| l.attended_on.is_some()) {
            if let Some(last) = list.iter().filter_map(|l| l.attended_on).max() {
                *perfect.entry(last).or_default() += 1;
            }
        }
    }
    Ok(vec![
        ("uni.noted", noted),
        ("uni.attended", attended),
        ("uni.hands_on", hands_on),
        ("uni.second_chance", second),
        ("uni.reviewed", reviewed),
        ("uni.solid", solid),
        ("uni.triple", triple),
        ("uni.on_top", on_top),
        ("uni.perfect", perfect),
    ])
}
