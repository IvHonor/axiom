//! A week or month of notes for the Analytics view: notes started, notes
//! worked on, and what they were about.
//!
//! Work on a note is read from its edits. Compacting a note buries the edits
//! it replaces but keeps their rows, so they're read here too: each one
//! still says when you wrote.

use std::collections::{BTreeSet, HashMap};

use chrono::Days;
use sea_orm::prelude::{Date, DateTimeUtc};
use sea_orm::{ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, QuerySelect};
use serde::Serialize;

use super::entities::{edit, note};
use super::service::{notes, split_tags};
use crate::error::Result;
use crate::features::period::{local_day, Compare, Headline, Period};

/// How many tags the period lists.
const TOP_TAGS: usize = 8;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotesAnalytics {
    /// Notes worked on: started or edited.
    pub headline: Headline,
    pub created: Compare,
    pub days: Vec<NotesDay>,
    pub tags: Vec<TagCount>,
    /// Notes now, not counting the trash.
    pub total: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotesDay {
    pub day: Date,
    pub created: usize,
    /// Notes written in, new ones included.
    pub worked_on: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TagCount {
    pub name: String,
    pub count: usize,
}

fn midnight_utc(day: Date) -> DateTimeUtc {
    day.and_hms_opt(0, 0, 0).expect("midnight exists").and_utc()
}

pub async fn report(db: &DatabaseConnection, period: Period) -> Result<NotesAnalytics> {
    let live: HashMap<String, note::Model> = notes().all(db).await?.into_iter().map(|n| (n.id.clone(), n)).collect();
    // A day either side, so every local day of the range is in.
    let edited: Vec<(String, DateTimeUtc)> = edit::Entity::find()
        .select_only()
        .columns([edit::Column::NoteId, edit::Column::CreatedAt])
        .filter(edit::Column::CreatedAt.gte(midnight_utc(period.trend_start() - Days::new(1))))
        .filter(edit::Column::CreatedAt.lt(midnight_utc(period.end + Days::new(1))))
        .into_tuple()
        .all(db)
        .await?;
    // Each note on each day it was worked on, once.
    let worked: BTreeSet<(Date, &str)> = edited
        .iter()
        .filter(|(id, _)| live.contains_key(id))
        .map(|(id, at)| (local_day(*at), id.as_str()))
        .chain(live.values().map(|n| (local_day(n.created_at), n.id.as_str())))
        .collect();
    let worked_within = |from: Date, to: Date| worked.range((from, "")..(to, "")).map(|(_, id)| *id);
    let created_on = |n: &note::Model| local_day(n.created_at);

    let mut tags: HashMap<String, usize> = HashMap::new();
    for id in worked_within(period.start, period.end).collect::<BTreeSet<_>>() {
        for tag in split_tags(&live[id].tags) {
            *tags.entry(tag).or_default() += 1;
        }
    }
    let mut tags: Vec<TagCount> = tags.into_iter().map(|(name, count)| TagCount { name, count }).collect();
    tags.sort_by(|a, b| b.count.cmp(&a.count).then_with(|| a.name.cmp(&b.name)));
    tags.truncate(TOP_TAGS);

    Ok(NotesAnalytics {
        headline: period.headline(|from, to| Some(worked_within(from, to).collect::<BTreeSet<_>>().len() as f64)),
        created: period.compare(|from, to| Some(live.values().filter(|n| (from..to).contains(&created_on(n))).count() as f64)),
        days: period.daily(|d| NotesDay {
            day: d,
            created: live.values().filter(|n| created_on(n) == d).count(),
            worked_on: worked.iter().filter(|(day, _)| *day == d).count(),
        }),
        tags,
        total: live.values().filter(|n| n.trashed_at.is_none()).count(),
    })
}

/// The `[[links]]` in some text, lowercased, each once.
fn links_in(text: &str) -> BTreeSet<String> {
    let mut found = BTreeSet::new();
    let mut rest = text;
    while let Some(start) = rest.find("[[") {
        let after = &rest[start + 2..];
        let Some(end) = after.find("]]") else { break };
        let name = after[..end].trim().to_lowercase();
        if !name.is_empty() && !name.contains('\n') {
            found.insert(name);
        }
        rest = &after[end + 2..];
    }
    found
}

/// For achievements alone (`crate::playground`), on this computer only (Notes is
/// encrypted): notes written, sticky colours used, notes tagged and filed, links
/// between notes, notes come back to on a later day, words, the most-linked note, and
/// the days you wrote. Notes in the trash don't count.
pub async fn achievement_days(db: &DatabaseConnection) -> Result<Vec<(&'static str, crate::playground::DayCounts)>> {
    use crate::playground::DayCounts;
    let live: Vec<note::Model> = notes().filter(note::Column::TrashedAt.is_null()).all(db).await?;
    let by_id: HashMap<&str, &note::Model> = live.iter().map(|n| (n.id.as_str(), n)).collect();
    // Every edit still says when you wrote, even those a compaction buried.
    let edited: Vec<(String, DateTimeUtc)> = edit::Entity::find().select_only().columns([edit::Column::NoteId, edit::Column::CreatedAt]).into_tuple().all(db).await?;
    let names: HashMap<String, &str> = live.iter().map(|n| (super::service::name_of(n).to_lowercase(), n.id.as_str())).filter(|(name, _)| !name.is_empty()).collect();

    let (mut written, mut colours, mut tagged, mut filed) = (DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new());
    let (mut links, mut words, mut hub, mut writing) = (DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new());
    let mut first_colour: HashMap<&str, Date> = HashMap::new();
    let mut linked_from: HashMap<&str, BTreeSet<&str>> = HashMap::new();
    for n in &live {
        let made = local_day(n.created_at);
        let touched = local_day(n.updated_at);
        *written.entry(made).or_default() += 1;
        *writing.entry(made).or_insert(0) = 1;
        if n.sticky && !n.color.is_empty() {
            let first = first_colour.entry(n.color.as_str()).or_insert(made);
            if made < *first {
                *first = made;
            }
        }
        if !split_tags(&n.tags).is_empty() {
            *tagged.entry(touched).or_default() += 1;
        }
        if n.folder_id.is_some() {
            *filed.entry(made).or_default() += 1;
        }
        if n.words > 0 {
            *words.entry(touched).or_default() += i64::from(n.words);
        }
        // Links that lead to another note.
        let mut out = 0;
        for name in links_in(&n.text) {
            if let Some(&to) = names.get(&name) {
                if to != n.id {
                    out += 1;
                    linked_from.entry(to).or_default().insert(n.id.as_str());
                }
            }
        }
        if out > 0 {
            *links.entry(touched).or_default() += out;
        }
    }
    for day in first_colour.into_values() {
        *colours.entry(day).or_default() += 1;
    }
    // The most-linked note, on the day it was last touched.
    for (to, from) in linked_from {
        let day = local_day(by_id[to].updated_at);
        let slot = hub.entry(day).or_default();
        *slot = (*slot).max(from.len() as i64);
    }
    // Notes come back to: an edit on a later day than the note was started, on the first such day.
    let mut revisited_on: HashMap<&str, Date> = HashMap::new();
    for (id, at) in &edited {
        let Some(n) = by_id.get(id.as_str()) else { continue };
        let day = local_day(*at);
        *writing.entry(day).or_insert(0) = 1;
        if day > local_day(n.created_at) {
            let first = revisited_on.entry(n.id.as_str()).or_insert(day);
            if day < *first {
                *first = day;
            }
        }
    }
    let mut revisited = DayCounts::new();
    for day in revisited_on.into_values() {
        *revisited.entry(day).or_default() += 1;
    }
    Ok(vec![
        ("notes.written", written),
        ("notes.colours", colours),
        ("notes.tagged", tagged),
        ("notes.filed", filed),
        ("notes.links", links),
        ("notes.revisited", revisited),
        ("notes.words", words),
        ("notes.hub", hub),
        ("notes.writing", writing),
    ])
}
