<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20270101090344 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Users, sessions, tabs and takes';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE app_user (id UUID NOT NULL, email VARCHAR(180) DEFAULT NULL, email_verified BOOLEAN NOT NULL, account_id VARCHAR(255) NOT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, language VARCHAR(2) DEFAULT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_88BDF3E9E7927C74 ON app_user (email)');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_88BDF3E99B6B5FBA ON app_user (account_id)');
        $this->addSql('CREATE TABLE tab (id UUID NOT NULL, name VARCHAR(120) NOT NULL, tuning JSON NOT NULL, notes JSON NOT NULL, note_count INT NOT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, owner_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_73E3430C7E3C61F9 ON tab (owner_id)');
        $this->addSql('CREATE TABLE take (id UUID NOT NULL, played_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, speed DOUBLE PRECISION NOT NULL, latency DOUBLE PRECISION NOT NULL, marks JSON NOT NULL, extras JSON NOT NULL, summary JSON NOT NULL, owner_id UUID NOT NULL, tab_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_37DD6E7B7E3C61F9 ON take (owner_id)');
        $this->addSql('CREATE INDEX IDX_37DD6E7B8D0C9323 ON take (tab_id)');
        $this->addSql('CREATE TABLE sessions (sess_id VARCHAR(128) NOT NULL, sess_data BYTEA NOT NULL, sess_lifetime INT NOT NULL, sess_time INT NOT NULL, PRIMARY KEY (sess_id))');
        $this->addSql('CREATE INDEX sess_lifetime_idx ON sessions (sess_lifetime)');
        $this->addSql('ALTER TABLE tab ADD FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE take ADD FOREIGN KEY (owner_id) REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE take ADD FOREIGN KEY (tab_id) REFERENCES tab (id) ON DELETE CASCADE NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE take');
        $this->addSql('DROP TABLE tab');
        $this->addSql('DROP TABLE app_user');
        $this->addSql('DROP TABLE sessions');
    }
}
