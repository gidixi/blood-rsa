// Random keys, messages and damage, against Node's OpenSSL.
//   blood build rsa_cross.main -o cross/rsa-cross.exe && node cross/run.mjs cross/rsa-cross.exe
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'

const exe = process.argv[2], rounds = Number(process.argv[3] ?? 6)
const { RSA_PKCS1_PSS_PADDING } = crypto.constants
const pick = (a) => a[crypto.randomInt(a.length)]
const flip = (b) => { const c = Buffer.from(b); c[crypto.randomInt(c.length)] ^= 1 << crypto.randomInt(8); return c }
const armor = (label, der) => `-----BEGIN ${label}-----\n${der.toString('base64').replace(/.{64}/g, '$&\n')}\n-----END ${label}-----\n`

function ask(requests) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe), out = []
    p.stdout.on('data', (d) => out.push(d))
    p.on('error', reject)
    p.on('close', (code) => resolve({ code, lines: Buffer.concat(out).toString().trim().split('\n') }))
    p.stdin.end(requests.map((r) => JSON.stringify(r)).join('\n') + '\n')
  })
}

async function round(bits) {
  const requests = [], checks = []
  const add = (op, hash, pem, msg, arg, check) => { requests.push({ op, hash, pem, msg: msg.toString('hex'), arg: arg.toString('hex') }); checks.push([op, check]) }
  const { privateKey, publicKey } = await new Promise((ok, no) => crypto.generateKeyPair('rsa', { modulusLength: bits }, (e, publicKey, privateKey) => e ? no(e) : ok({ publicKey, privateKey })))
  const privatePem = () => privateKey.export({ type: pick(['pkcs1', 'pkcs8']), format: 'pem' })
  const publicPem = () => publicKey.export({ type: pick(['pkcs1', 'spki']), format: 'pem' })
  for (let i = 0; i < 12; i++) {
    const msg = crypto.randomBytes(crypto.randomInt(400)), hash = pick(['sha256', 'sha384', 'sha512'])
    const pss = { padding: RSA_PKCS1_PSS_PADDING, saltLength: crypto.createHash(hash).digest().length }
    const sig = crypto.sign(hash, msg, privateKey), sigPss = crypto.sign(hash, msg, { key: privateKey, ...pss })
    add('sign_pkcs1', hash, privatePem(), msg, Buffer.alloc(0), (a) => a === sig.toString('hex'))
    add('sign_pss', hash, privatePem(), msg, crypto.randomBytes(32), (a) => crypto.verify(hash, msg, { key: publicKey, ...pss }, Buffer.from(a, 'hex')))
    add('verify_pkcs1', hash, publicPem(), msg, sig, (a) => a === 'true')
    add('verify_pss', hash, publicPem(), msg, sigPss, (a) => a === 'true')
    add('verify_pkcs1', hash, publicPem(), msg, flip(sig), (a) => a === 'false')
    add('verify_pss', hash, publicPem(), msg, flip(sigPss), (a) => a === 'false')
    if (msg.length) add('verify_pkcs1', hash, publicPem(), flip(msg), sig, (a) => a === 'false')
  }
  // Damaged keys: never a crash, and never a signature that does not verify.
  const der = { 'PRIVATE KEY': privateKey.export({ type: 'pkcs8', format: 'der' }), 'RSA PRIVATE KEY': privateKey.export({ type: 'pkcs1', format: 'der' }), 'PUBLIC KEY': publicKey.export({ type: 'spki', format: 'der' }), 'RSA PUBLIC KEY': publicKey.export({ type: 'pkcs1', format: 'der' }) }
  for (let i = 0; i < 400; i++) {
    const label = pick(Object.keys(der)), secret = label.includes('PRIVATE'), msg = Buffer.from('m')
    const near = Buffer.from(der[label]), at = crypto.randomInt(2) ? crypto.randomInt(40) : crypto.randomInt(near.length)
    near[at] = crypto.randomInt(256)
    const bad = crypto.randomInt(8) ? near : near.subarray(0, crypto.randomInt(near.length))
    const sig = crypto.sign('sha256', msg, privateKey), same = bad.equals(der[label])
    add(secret ? 'sign_pkcs1' : 'verify_pkcs1', 'sha256', armor(label, bad), msg, sig, (a) => same || a.startsWith('error') || a === 'false' || (secret && a === sig.toString('hex')))
  }
  const { code, lines } = await ask(requests)
  const wrong = checks.flatMap(([op, check], i) => check(lines[i] ?? '') ? [] : [`${bits} bit, ${op}: ${String(lines[i]).slice(0, 60)}`])
  if (code !== 0) wrong.push(`${bits} bit: exit code ${code} after ${lines.length} of ${requests.length}`)
  return { count: requests.length, wrong }
}

const sizes = [2048, 2048, 2056, 3072, 3080, 4096]
const start = Date.now(), wrong = []
let count = 0
for (let i = 0; i < rounds; i += 6) {
  for (const r of await Promise.all(sizes.slice(0, rounds - i).map(round))) { count += r.count; wrong.push(...r.wrong) }
}
console.log(wrong.slice(0, 20).join('\n'))
console.log(`${count} comparisons, ${wrong.length} differences, ${Math.round((Date.now() - start) / 1000)} s`)
process.exit(wrong.length ? 1 : 0)
