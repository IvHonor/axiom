//! Learning's migrations, oldest first. Never edit or rename one that has
//! shipped; add a new one instead.

use sea_orm_migration::MigrationTrait;

mod m001_learning_schema;
mod m002_learnt_on;

pub fn all() -> Vec<Box<dyn MigrationTrait>> {
    vec![Box::new(m001_learning_schema::Migration), Box::new(m002_learnt_on::Migration)]
}
