export interface Env {
  DB: D1Database
  MEDIA_BUCKET: R2Bucket
  JWT_SECRET: string
}

export interface AdminUserPayload {
  sub: string
  email: string
  role: 'admin'
  iat: number
  exp: number
}

export interface AppVariables {
  admin: AdminUserPayload
}

export type AppEnv = {
  Bindings: Env
  Variables: AppVariables
}
