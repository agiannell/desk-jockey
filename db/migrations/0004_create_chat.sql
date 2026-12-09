create table if not exists chat (
    chat_id uuid default gen_random_uuid() primary key,
    content text,
    room_id uuid
);
