delete from room_junction
where room_id = $1;

delete from chat
where room_id = $1;

delete from room
where room_id = $1;
