import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const scrypt = (password, salt) => scryptSync(password, salt, 64)
const DUMMY = { salt: 'med-soft', hash: scrypt('-', 'med-soft') }

export const auth = {
  hash(password) {
    const salt = randomBytes(16).toString('hex')
    return `${salt}:${scrypt(password, salt).toString('hex')}`
  },
  verify(password, stored) {
    const [salt, hash] = stored?.split(':') ?? []
    // Login mavjud bo'lmasa ham bir xil vaqt sarflanadi, shunda loginlarni taxmin qilib bo'lmaydi.
    const actual = scrypt(password, salt ?? DUMMY.salt)
    return !!hash && timingSafeEqual(actual, Buffer.from(hash, 'hex'))
  },
  newToken: () => randomBytes(32).toString('hex'),
  tokenHash: (token) => createHash('sha256').update(token).digest('hex'),
}
