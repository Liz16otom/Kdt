const fs = require('fs')
const path = require('path')
const { createClient } = require('@supabase/supabase-js')

function loadEnv(file) {
  const content = fs.readFileSync(file, 'utf8')
  const lines = content.split(/\r?\n/)
  const env = {}
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/)
    if (m) env[m[1]] = m[2]
  }
  return env
}

const envFile = path.join(__dirname, '..', 'renderer', '.env.local')
if (!fs.existsSync(envFile)) {
  console.error('.env.local not found at', envFile)
  process.exit(2)
}

const env = loadEnv(envFile)
const url = env.NEXT_PUBLIC_SUPABASE_URL
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in', envFile)
  process.exit(2)
}

console.log('Using Supabase URL:', url)

const supabase = createClient(url, key)

async function run() {
  try {
    const { data: deps, error: errD } = await supabase.from('departments').select('*').limit(5)
    if (errD) {
      console.error('departments error:', errD.message)
    } else {
      console.log('departments sample:', deps)
    }

    const { data: prods, error: errP } = await supabase.from('products').select('*').limit(5)
    if (errP) {
      console.error('products error:', errP.message)
    } else {
      console.log('products sample:', prods)
    }
  } catch (e) {
    console.error('unexpected error', e.message)
    process.exit(1)
  }
}

run()
