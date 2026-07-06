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

const supabase = createClient(url, key)

async function run() {
  try {
    const deptName = 'AUTOGEN_TEST_DEPT'
    // check or create department
    let { data: existing } = await supabase.from('departments').select('id,name').eq('name', deptName).limit(1).maybeSingle()
    let deptId
    if (existing && existing.id) {
      deptId = existing.id
      console.log('Department exists:', existing)
    } else {
      const { data: created, error: createErr } = await supabase.from('departments').insert({ name: deptName, description: 'Generado por script de prueba' }).select().single()
      if (createErr) {
        console.error('Error creando departamento:', createErr.message)
        process.exit(1)
      }
      deptId = created.id
      console.log('Departamento creado:', created)
    }

    const testProduct = {
      name: 'PRUEBA_AUTOGEN',
      sale_price: 123,
      department_id: deptId,
      active: true,
    }

    const { data: inserted, error: insertErr } = await supabase.from('products').insert(testProduct).select().single()
    if (insertErr) {
      console.error('Error insertando producto:', insertErr.message)
      process.exit(1)
    }

    console.log('Producto insertado:', inserted)
    console.log('\nAhora borrando el producto de prueba para dejar la BD limpia...')
    const { error: delErr } = await supabase.from('products').delete().eq('id', inserted.id)
    if (delErr) {
      console.error('Error borrando producto:', delErr.message)
    } else {
      console.log('Producto de prueba eliminado.')
    }

    // Optionally remove created department if it was created now and had no other products
    // We'll leave it to avoid accidental deletions.

    process.exit(0)
  } catch (e) {
    console.error('Unexpected error:', e.message)
    process.exit(1)
  }
}

run()
