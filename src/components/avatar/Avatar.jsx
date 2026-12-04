import { useState } from 'react'

const getInitials = (displayName = '') => {
  const [first = '', last = ''] = displayName.trim().split(/\s+/)
  return `${first[0] || ''}${last[0] || ''}`.toUpperCase()
}

const Avatar = ({ src, displayName, className = '', alt = 'profile' }) => {
  const [failedSrc, setFailedSrc] = useState(null)

  if (!src || src === failedSrc) {
    return (
      <div className={`avatar-monogram ${className}`}>
        {getInitials(displayName)}
      </div>
    )
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
    />
  )
}

export default Avatar
