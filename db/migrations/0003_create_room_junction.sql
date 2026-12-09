create table if not exists room_junction (
    junction_id uuid default gen_random_uuid() primary key,
    room_id uuid,
    user_id uuid
);
