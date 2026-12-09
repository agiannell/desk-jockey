create table if not exists room (
    room_id uuid default gen_random_uuid() primary key,
    room_name text not null,
    room_pic text,
    password text,
    is_private boolean default false not null,
    is_collaborative boolean default false not null,
    genre text,
    description text,
    created_by uuid
);
