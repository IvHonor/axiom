//! A week or month across every project for the Analytics view: what got
//! finished, what came in, how long it took and whether it was on time.

use std::collections::HashMap;

use sea_orm::prelude::Date;
use sea_orm::DatabaseConnection;
use serde::Serialize;

use super::entities::task;
use super::service::{items, links, projects, tasks, templates};
use crate::error::Result;
use crate::features::period::{local_day, percent, Compare, Headline, Period};
use crate::playground::DayCounts;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoardAnalytics {
    /// Tasks completed.
    pub headline: Headline,
    pub created: Compare,
    /// Of the tasks completed that had a due date, the share done by it.
    pub on_time: Compare,
    /// Middle time from adding a task to finishing it, in days.
    pub cycle_days: Compare,
    /// Open now, and how many of those are overdue.
    pub open: usize,
    pub overdue: usize,
    pub days: Vec<BoardDay>,
    /// Completed in the period, most first; projects with none are left out.
    pub projects: Vec<ProjectDone>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoardDay {
    pub day: Date,
    pub completed: usize,
    pub created: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectDone {
    pub id: String,
    pub name: String,
    pub color: String,
    pub completed: usize,
}

fn median(mut values: Vec<f64>) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    values.sort_by(f64::total_cmp);
    let mid = values.len() / 2;
    Some(if values.len() % 2 == 0 { (values[mid - 1] + values[mid]) / 2.0 } else { values[mid] })
}

pub async fn report(db: &DatabaseConnection, period: Period) -> Result<BoardAnalytics> {
    let all: Vec<task::Model> = tasks().all(db).await?;
    let completed_on = |t: &task::Model| t.completed_at.map(local_day);
    let done_within = |from: Date, to: Date| all.iter().filter(move |t| completed_on(t).is_some_and(|d| d >= from && d < to));

    let mut by_project: HashMap<&str, usize> = HashMap::new();
    for t in done_within(period.start, period.end) {
        *by_project.entry(t.project_id.as_str()).or_default() += 1;
    }
    let mut done_by_project: Vec<ProjectDone> = projects()
        .all(db)
        .await?
        .into_iter()
        .filter_map(|p| {
            let completed = *by_project.get(p.id.as_str())?;
            Some(ProjectDone { id: p.id, name: p.name, color: p.color, completed })
        })
        .collect();
    done_by_project.sort_by(|a, b| b.completed.cmp(&a.completed).then_with(|| a.name.cmp(&b.name)));

    let open: Vec<&task::Model> = all.iter().filter(|t| !t.archived && t.completed_at.is_none()).collect();
    Ok(BoardAnalytics {
        headline: period.headline(|from, to| Some(done_within(from, to).count() as f64)),
        created: period.compare(|from, to| Some(all.iter().filter(|t| (from..to).contains(&local_day(t.created_at))).count() as f64)),
        on_time: period.compare(|from, to| {
            let due: Vec<_> = done_within(from, to).filter(|t| t.due_date.is_some()).collect();
            percent(due.iter().filter(|t| completed_on(t) <= t.due_date).count(), due.len())
        }),
        cycle_days: period.compare(|from, to| {
            median(done_within(from, to).filter_map(|t| t.completed_at.map(|done| (done - t.created_at).num_minutes() as f64 / 1440.0)).collect())
        }),
        open: open.len(),
        overdue: open.iter().filter(|t| t.due_date.is_some_and(|d| d < period.today)).count(),
        days: period.daily(|d| BoardDay {
            day: d,
            completed: all.iter().filter(|t| completed_on(t) == Some(d)).count(),
            created: all.iter().filter(|t| local_day(t.created_at) == d).count(),
        }),
        projects: done_by_project,
    })
}


/// Every day's completed tasks, for the Playground (`crate::playground`).
/// Shared boards are left out: anyone on them may have completed a task.
/// Projects shared with others: their cards are everyone's, so they don't count as yours.
async fn shared_projects(db: &DatabaseConnection) -> std::collections::HashSet<String> {
    use sea_orm::{ConnectionTrait, DbBackend, Statement};
    db.query_all_raw(Statement::from_string(DbBackend::Sqlite, "SELECT id FROM sync_spaces"))
        .await
        .unwrap_or_default()
        .into_iter()
        .filter_map(|row| row.try_get::<String>("", "id").ok())
        .collect()
}

pub async fn playground_days(db: &DatabaseConnection) -> Result<Vec<(&'static str, DayCounts)>> {
    let shared = shared_projects(db).await;
    let mut done = DayCounts::new();
    for t in tasks().all(db).await?.into_iter().filter(|t| !shared.contains(&t.project_id)) {
        if let Some(at) = t.completed_at {
            *done.entry(local_day(at)).or_default() += 1;
        }
    }
    Ok(vec![("project_board.done", done)])
}

/// How many cards a project needs for finishing it all to count as Shipped It.
pub const SHIPPED_MIN_CARDS: usize = 5;

/// For achievements alone (`crate::playground`), from your own projects: templates
/// made, checklist items ticked, cards finished with a label, broken down and done,
/// on time, or of high priority, and whole projects shipped.
pub async fn achievement_days(db: &DatabaseConnection) -> Result<Vec<(&'static str, DayCounts)>> {
    let shared = shared_projects(db).await;
    let mine: Vec<task::Model> = tasks().all(db).await?.into_iter().filter(|t| !shared.contains(&t.project_id)).collect();
    let ids: std::collections::HashSet<&str> = mine.iter().map(|t| t.id.as_str()).collect();
    let labelled: std::collections::HashSet<String> = links().all(db).await?.into_iter().map(|l| l.task_id).collect();
    let mut checklists: HashMap<String, (usize, usize)> = HashMap::new();
    let mut ticked = DayCounts::new();
    for item in items().all(db).await? {
        if !ids.contains(item.task_id.as_str()) {
            continue;
        }
        let entry = checklists.entry(item.task_id.clone()).or_default();
        entry.0 += 1;
        if item.done {
            entry.1 += 1;
            *ticked.entry(local_day(item.updated_at)).or_default() += 1;
        }
    }
    let mut subtasks: HashMap<&str, (usize, usize)> = HashMap::new();
    for t in &mine {
        if let Some(parent) = &t.parent_task_id {
            let entry = subtasks.entry(parent.as_str()).or_default();
            entry.0 += 1;
            entry.1 += usize::from(t.completed_at.is_some());
        }
    }

    let (mut labelled_done, mut broken_down, mut on_time, mut high) = (DayCounts::new(), DayCounts::new(), DayCounts::new(), DayCounts::new());
    for t in &mine {
        let Some(at) = t.completed_at else { continue };
        let day = local_day(at);
        if labelled.contains(&t.id) {
            *labelled_done.entry(day).or_default() += 1;
        }
        let (items_total, items_done) = checklists.get(&t.id).copied().unwrap_or_default();
        let (subs_total, subs_done) = subtasks.get(t.id.as_str()).copied().unwrap_or_default();
        if items_total + subs_total > 0 && items_done == items_total && subs_done == subs_total {
            *broken_down.entry(day).or_default() += 1;
        }
        if t.due_date.is_some_and(|due| day <= due) {
            *on_time.entry(day).or_default() += 1;
        }
        if t.priority >= 3 {
            *high.entry(day).or_default() += 1;
        }
    }

    // A project shipped: every card that isn't archived done, five at least, on the day the last one was.
    let mut by_project: HashMap<&str, Vec<&task::Model>> = HashMap::new();
    for t in mine.iter().filter(|t| !t.archived) {
        by_project.entry(t.project_id.as_str()).or_default().push(t);
    }
    let mut shipped = DayCounts::new();
    for cards in by_project.values() {
        if cards.len() >= SHIPPED_MIN_CARDS && cards.iter().all(|t| t.completed_at.is_some()) {
            if let Some(last) = cards.iter().filter_map(|t| t.completed_at).max() {
                *shipped.entry(local_day(last)).or_default() += 1;
            }
        }
    }

    let mut made = DayCounts::new();
    for t in templates().all(db).await?.into_iter().filter(|t| !shared.contains(&t.project_id)) {
        *made.entry(local_day(t.created_at)).or_default() += 1;
    }

    Ok(vec![
        ("project_board.templates", made),
        ("project_board.ticked", ticked),
        ("project_board.labelled", labelled_done),
        ("project_board.broken_down", broken_down),
        ("project_board.on_time", on_time),
        ("project_board.high", high),
        ("project_board.shipped", shipped),
    ])
}

#[cfg(test)]
mod tests {
    use super::median;

    #[test]
    fn the_middle_of_an_even_list_is_between_its_two_middles() {
        assert_eq!(median(vec![4.0, 1.0, 3.0, 2.0]), Some(2.5));
        assert_eq!(median(vec![5.0, 1.0, 3.0]), Some(3.0));
        assert_eq!(median(vec![]), None);
    }
}
