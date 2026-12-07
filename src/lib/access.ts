import type { Access, FieldAccess } from 'payload'

export const isPayloadAdmin: Access = ({ req }) => {
  return req.user?.collection === 'admins'
}

export const isAdminFieldAccess: FieldAccess = ({ req }) => {
  return req.user?.collection === 'admins'
}

export const publicPublishedOnlyOrAdmin: Access = ({ req }) => {
  if (req.user?.collection === 'admins') {
    return true
  }
  return {
    _status: {
      equals: 'published',
    },
  }
}
