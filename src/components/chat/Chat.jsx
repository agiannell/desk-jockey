import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router";
import { RiSendPlaneFill } from 'react-icons/ri';
import Messages from '../Messages/Messages';

const Chat = (props) => {
  const [messages, setMessages] = useState([])
  const { id } = useParams()
  const [message, setMessage] = useState('')
  const messagesContainerRef = useRef(null)
  const { username, userId, socket } = props

  const sendMessage = e => {
    e.preventDefault()

    socket.emit('message', { socketUserId: userId, username, message, roomId: id })
    setMessage('')
  }

  useEffect(() => {
    if (!socket) return

    const addMessage = ({ socketUserId, username, message }) => {
      setMessages(m => [...m, { socketUserId, username, message }])
    }

    socket.on('message', addMessage)
    return () => socket.off('message', addMessage)
  }, [socket])

  useEffect(() => {
    const container = messagesContainerRef.current
    container.scrollTop = container.scrollHeight
  }, [messages])

  return (
    <div className='chat-container'>
      <div className='messages-container' ref={messagesContainerRef}>
        {messages.map((el, id) => (
          <Messages
            key={id}
            socketUserId={el.socketUserId}
            userId={userId}
            message={el.message}
            username={el.username}
          />
        ))}
      </div>
      <form>
        <input
          onChange={e => setMessage(e.target.value)}
          value={message}
          placeholder='Your Message...' />
        <button onClick={e => sendMessage(e)}><RiSendPlaneFill size='1.5rem' /></button>
      </form>
    </div>
  )
}

export default Chat;
