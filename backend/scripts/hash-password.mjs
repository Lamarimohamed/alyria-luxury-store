#!/usr/bin/env node
/**
 * Local password hashing script mirroring /backend/src/lib/password.ts
 * Uses Web Crypto PBKDF2-SHA256 (100,000 iterations, 16-byte random salt).
 *
 * Usage in PowerShell:
 *   node scripts/hash-password.mjs "YourStrongAdminPassword" "admin@alyria.world"
 */

import { webcrypto } from 'node:crypto'

const cryptoApi = globalThis.crypto ?? webcrypto
const PBKDF2_ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BYTES = 32
const ALGORITHM_TAG = 'pbkdf2_sha256'

function toBase64(bytes) {
  return Buffer.from(bytes).toString('base64')
}

async function hashPassword(password) {
  const salt = cryptoApi.getRandomValues(new Uint8Array(SALT_BYTES))
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations: PBKDF2_ITERATIONS,
    },
    keyMaterial,
    HASH_BYTES * 8,
  )
  return `${ALGORITHM_TAG}$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`
}

const password = process.argv[2]
const email = (process.argv[3] || 'admin@alyria.world').trim().toLowerCase()

if (!password || password.length < 8) {
  console.error('Usage: node scripts/hash-password.mjs "<password (min 8 chars)>" "[admin-email]"')
  process.exit(1)
}

const hash = await hashPassword(password)
const adminId = `adm_${cryptoApi.randomUUID().replace(/-/g, '').slice(0, 16)}`

console.log('\nPassword hash:')
console.log(hash)
console.log('\nInsert into local D1:')
console.log(
  `npx wrangler d1 execute alyria-db --local --command "INSERT INTO admin_users (id, email, password_hash, role) VALUES ('${adminId}', '${email}', '${hash}', 'admin');"`,
)
console.log('\nInsert into remote D1:')
console.log(
  `npx wrangler d1 execute alyria-db --remote --command "INSERT INTO admin_users (id, email, password_hash, role) VALUES ('${adminId}', '${email}', '${hash}', 'admin');"`,
)
