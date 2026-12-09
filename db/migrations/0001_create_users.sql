create table if not exists users (
    user_id uuid default gen_random_uuid() primary key,
    display_name text not null,
    email text not null unique,
    profile_pic text not null,
    created_at timestamp default current_timestamp not null,
    playlist_uri text
);
