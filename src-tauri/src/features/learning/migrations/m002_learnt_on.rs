//! When a unit came through its last spaced review, for the Long Memory
//! achievement. Units learnt before this existed have none.

use sea_orm_migration::{prelude::*, schema::*};

pub struct Migration;

impl MigrationName for Migration {
    fn name(&self) -> &str {
        "m002_learning_learnt_on"
    }
}

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, m: &SchemaManager) -> Result<(), DbErr> {
        m.alter_table(Table::alter().table(Units::Table).add_column(date_null(Units::LearntOn)).to_owned()).await
    }
}

#[derive(DeriveIden)]
enum Units {
    #[sea_orm(iden = "learning_units")]
    Table,
    LearntOn,
}
