-- Urukais Redes initial schema (PostgreSQL 16).
-- Applied by the official postgres image only when pg_data is empty. For an
-- existing database, use a migration tool rather than re-running this file.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE social_provider AS ENUM ('youtube', 'instagram');
CREATE TYPE social_account_status AS ENUM ('active', 'expired', 'revoked', 'error');
CREATE TYPE audit_action AS ENUM (
    'login',
    'connect_account',
    'disconnect_account',
    'sync_error',
    'token_refreshed'
);

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email citext NOT NULL UNIQUE,
    password_hash text NOT NULL,
    full_name text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_nonempty CHECK (length(trim(email::text)) > 0),
    CONSTRAINT users_password_hash_nonempty CHECK (length(password_hash) > 0)
);

CREATE TABLE social_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider social_provider NOT NULL,
    provider_account_id text NOT NULL,
    username text,
    display_name text,
    avatar_url text,
    status social_account_status NOT NULL DEFAULT 'active',
    last_synced_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    -- MVP policy: one Urukais user owns a given external identity.
    CONSTRAINT social_accounts_provider_identity_unique UNIQUE (provider, provider_account_id),
    CONSTRAINT social_accounts_provider_id_nonempty CHECK (length(provider_account_id) > 0)
);
CREATE INDEX social_accounts_user_provider_idx ON social_accounts(user_id, provider);

CREATE TABLE oauth_credentials (
    social_account_id uuid PRIMARY KEY
        REFERENCES social_accounts(id) ON DELETE CASCADE,
    access_token_ciphertext bytea NOT NULL,
    access_token_nonce bytea NOT NULL,
    access_token_auth_tag bytea NOT NULL,
    access_token_key_version text NOT NULL,
    refresh_token_ciphertext bytea,
    refresh_token_nonce bytea,
    refresh_token_auth_tag bytea,
    refresh_token_key_version text,
    scopes text[] NOT NULL DEFAULT '{}',
    expires_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT oauth_access_token_ciphertext_nonempty CHECK (octet_length(access_token_ciphertext) > 0),
    CONSTRAINT oauth_refresh_fields_consistent CHECK (
        (refresh_token_ciphertext IS NULL AND refresh_token_nonce IS NULL AND refresh_token_auth_tag IS NULL AND refresh_token_key_version IS NULL)
        OR
        (refresh_token_ciphertext IS NOT NULL AND refresh_token_nonce IS NOT NULL AND refresh_token_auth_tag IS NOT NULL AND refresh_token_key_version IS NOT NULL)
    )
);

CREATE TABLE account_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    social_account_id uuid NOT NULL
        REFERENCES social_accounts(id) ON DELETE CASCADE,
    subscribers_count bigint,
    followers_count bigint,
    total_posts_count bigint,
    total_views_count bigint,
    captured_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT account_snapshots_nonnegative_counts CHECK (
        (subscribers_count IS NULL OR subscribers_count >= 0)
        AND (followers_count IS NULL OR followers_count >= 0)
        AND (total_posts_count IS NULL OR total_posts_count >= 0)
        AND (total_views_count IS NULL OR total_views_count >= 0)
    )
);
CREATE INDEX account_snapshots_latest_idx ON account_snapshots(social_account_id, captured_at DESC);

CREATE TABLE recent_posts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    social_account_id uuid NOT NULL
        REFERENCES social_accounts(id) ON DELETE CASCADE,
    provider_post_id text NOT NULL,
    title_or_caption text,
    media_type text,
    provider_media_type text,
    permalink text,
    thumbnail_url text,
    views_count bigint,
    likes_count bigint,
    comments_count bigint,
    published_at timestamptz,
    synced_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT recent_posts_provider_id_unique UNIQUE (social_account_id, provider_post_id),
    CONSTRAINT recent_posts_counts_nonnegative CHECK (
        (views_count IS NULL OR views_count >= 0)
        AND (likes_count IS NULL OR likes_count >= 0)
        AND (comments_count IS NULL OR comments_count >= 0)
    )
);
CREATE INDEX recent_posts_account_published_idx
    ON recent_posts(social_account_id, published_at DESC NULLS LAST);

CREATE TABLE audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    action audit_action NOT NULL,
    provider social_provider,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    ip_address inet,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT audit_logs_metadata_object CHECK (jsonb_typeof(metadata) = 'object')
);
CREATE INDEX audit_logs_user_created_idx ON audit_logs(user_id, created_at DESC);

-- App-owned refresh sessions are intentionally separate from provider OAuth
-- credentials. Store only a hash of the opaque refresh token, never the token.
CREATE TABLE auth_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash bytea NOT NULL UNIQUE,
    family_id uuid NOT NULL DEFAULT gen_random_uuid(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_used_at timestamptz,
    CONSTRAINT auth_sessions_expiry_after_creation CHECK (expires_at > created_at),
    CONSTRAINT auth_sessions_hash_nonempty CHECK (octet_length(refresh_token_hash) > 0)
);
CREATE INDEX auth_sessions_user_active_idx ON auth_sessions(user_id, expires_at)
    WHERE revoked_at IS NULL;
