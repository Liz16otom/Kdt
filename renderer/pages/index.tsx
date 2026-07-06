import Head from 'next/head'
import type { FormEvent } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type ViewName = 'venta' | 'inventario' | 'ia'

type Department = {
  id: string
  name: string
  description: string
}

type InventoryProduct = {
  id: string
  name: string
  department: string
  stock: number
  min: number
  price: number
  category: string
}

type TicketItem = InventoryProduct & {
  quantity: number
}

type ProductForm = {
  id: string
  name: string
  department: string
  stock: string
  min: string
  price: string
}

type DepartmentForm = {
  name: string
  description: string
}

type SalesHomeProps = {
  filteredProducts: InventoryProduct[]
  productCount: number
  ticketItems: TicketItem[]
  ticketTotal: number
  onAddProduct: (product: InventoryProduct) => void
  onClearTicket: () => void
}

type InventoryHomeProps = {
  inventoryRows: InventoryProduct[]
  departments: Department[]
  formMessage: string
  connectionStatus: string
  onCreateProduct: (product: InventoryProduct) => Promise<boolean>
  onCreateDepartment: (department: Department) => Promise<boolean>
}

type AIAnalystHomeProps = {
  inventoryRows: InventoryProduct[]
  departments: Department[]
  aiMessages: Array<{ role: 'assistant' | 'user'; content: string }>
  aiInput: string
  isLoading: boolean
  onAiInputChange: (value: string) => void
  onAiSubmit: (event: FormEvent) => void
}

const productsTable = 'products'
const departmentsTable = 'departments'

const initialDepartments: Department[] = [
  { id: 'D-001', name: 'Pan dulce', description: 'Productos dulces de panaderia' },
  { id: 'D-002', name: 'Pan blanco', description: 'Pan salado y de consumo diario' },
  { id: 'D-003', name: 'Baguettes', description: 'Pan tipo baguette' },
  { id: 'D-004', name: 'Pasteles', description: 'Pasteles completos y porcion' },
  { id: 'D-005', name: 'Temporada', description: 'Productos de venta temporal' },
]

const initialInventoryRows: InventoryProduct[] = [
  { id: 'P-001', name: 'Rosca de Reyes Chica', department: 'Temporada', stock: 14, min: 5, price: 190, category: 'temporada' },
  { id: 'P-002', name: 'Pan Dulce Varios', department: 'Pan dulce', stock: 82, min: 25, price: 9, category: 'pan-dulce' },
  { id: 'P-003', name: 'Baguette', department: 'Baguettes', stock: 21, min: 12, price: 25, category: 'baguettes' },
  { id: 'P-004', name: 'Bolillo', department: 'Pan blanco', stock: 146, min: 50, price: 2, category: 'pan-blanco' },
  { id: 'P-005', name: 'Pastel de Chocolate', department: 'Pasteles', stock: 6, min: 3, price: 280, category: 'pasteles' },
]

const emptyProductForm: ProductForm = {
  id: '',
  name: '',
  department: '',
  stock: '',
  min: '',
  price: '',
}

const emptyDepartmentForm: DepartmentForm = {
  name: '',
  description: '',
}

function formatCurrency(value: number) {
  return value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
}

function buildCode(prefix: string, currentLength: number) {
  return `${prefix}-${String(currentLength + 1).padStart(3, '0')}`
}

function toSlug(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export default function IndexPage() {
  const [activeView, setActiveView] = useState<ViewName>('venta')
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [accountOpen, setAccountOpen] = useState(false)
  const [ticketItems, setTicketItems] = useState<TicketItem[]>([])
  const [departments, setDepartments] = useState<Department[]>(initialDepartments)
  const [inventoryRows, setInventoryRows] = useState<InventoryProduct[]>(initialInventoryRows)
  const [formMessage, setFormMessage] = useState('')
  const [aiInput, setAiInput] = useState('')
  const [isAiLoading, setIsAiLoading] = useState(false)
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'assistant' | 'user'; content: string }>>([
    {
      role: 'assistant',
      content: 'Hola, soy tu analista IA. Puedo resumir inventario, revisar alertas y responder preguntas sobre ventas e inventario en lenguaje natural.',
    },
  ])
  const [dbSchema, setDbSchema] = useState({
    departmentIsId: false,
    priceIsSalePrice: false,
    hasCategory: false,
    hasStock: false,
    hasMin: false,
  })
  const [connectionStatus, setConnectionStatus] = useState(
    isSupabaseConfigured ? 'Conectando con Supabase...' : 'Modo local: faltan variables NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.',
  )

  useEffect(() => {
    let isMounted = true

    async function loadInventoryData() {
      if (!supabase) {
        return
      }

      const [departmentsResult, productsResult] = await Promise.all([
        supabase.from(departmentsTable).select('id,name,description').order('name', { ascending: true }),
        // Use a broad product select so we can detect the actual schema in this database.
        supabase.from(productsTable).select('*').order('name', { ascending: true }),
      ])

      if (!isMounted) {
        return
      }

      if (departmentsResult.error || productsResult.error) {
        setConnectionStatus('Supabase conectado, pero no se pudieron leer las tablas products/departments. Se muestran datos locales.')
        return
      }

      if (departmentsResult.data?.length) {
        setDepartments(departmentsResult.data as Department[])
      }

      if (productsResult.data?.length) {
        // detect schema from sample row
        const sample = productsResult.data[0]
        const detected = {
          departmentIsId: Boolean(sample && Object.prototype.hasOwnProperty.call(sample, 'department_id')),
          priceIsSalePrice: Boolean(sample && Object.prototype.hasOwnProperty.call(sample, 'sale_price')),
          hasCategory: Boolean(sample && Object.prototype.hasOwnProperty.call(sample, 'category')),
          hasStock: Boolean(sample && Object.prototype.hasOwnProperty.call(sample, 'stock')),
          hasMin: Boolean(sample && Object.prototype.hasOwnProperty.call(sample, 'min')),
        }
        setDbSchema(detected)
        // Build a map from department id -> name for mapping department_id values
        const deptMap = new Map<string, string>()
        if (departmentsResult.data) {
          for (const d of departmentsResult.data as Department[]) {
            deptMap.set(d.id, d.name)
          }
        }

        // Normalize product fields to the InventoryProduct shape the UI expects
        const normalized = (productsResult.data as any[]).map((p) => {
          const rawDept = p.department || p.department_id || ''
          const deptName = deptMap.get(rawDept) || rawDept

          return {
            id: p.id,
            name: p.name,
            department: deptName,
            stock: Number(p.stock ?? 0),
            min: Number(p.min ?? 0),
            price: Number(p.price ?? p.sale_price ?? 0),
            category: detected.hasCategory ? p.category ?? '' : '',
          }
        })

        setInventoryRows(normalized as InventoryProduct[])
      }

      setConnectionStatus('Supabase conectado.')
    }

    loadInventoryData()

    return () => {
      isMounted = false
    }
  }, [])

  const categories = useMemo(() => {
    return [
      { id: 'all', label: 'Todos los productos', icon: '*' },
      ...departments.map((department) => ({
        id: toSlug(department.name),
        label: department.name,
        icon: '+',
      })),
    ]
  }, [departments])

  const filteredProducts = useMemo(() => {
    return inventoryRows.filter((product) => {
      const matchesCategory = activeCategory === 'all' || product.category === activeCategory
      const matchesSearch =
        product.name.toLowerCase().includes(search.toLowerCase()) ||
        product.id.toLowerCase().includes(search.toLowerCase())

      return matchesCategory && matchesSearch
    })
  }, [activeCategory, inventoryRows, search])

  const ticketTotal = ticketItems.reduce((total, item) => total + item.price * item.quantity, 0)

  const handleAddProduct = (product: InventoryProduct) => {
    setTicketItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.id === product.id)

      if (existingItem) {
        return currentItems.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }

      return [...currentItems, { ...product, quantity: 1 }]
    })
  }

  const handleOpenView = (view: ViewName) => {
    setActiveView(view)
    setAccountOpen(false)
  }

  const handleAiSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const prompt = aiInput.trim()
    if (!prompt || isAiLoading) {
      return
    }

    setIsAiLoading(true)
    setAiMessages((currentMessages) => [...currentMessages, { role: 'user', content: prompt }])
    setAiInput('')

    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
      })

      const payload = await response.json()
      const answer = payload?.answer || 'No pude generar una respuesta en este momento.'

      setAiMessages((currentMessages) => [...currentMessages, { role: 'assistant', content: answer }])
    } catch (error) {
      setAiMessages((currentMessages) => [
        ...currentMessages,
        { role: 'assistant', content: 'No pude contactar el motor del asistente. Intenta de nuevo en unos segundos.' },
      ])
    } finally {
      setIsAiLoading(false)
    }
  }

  const handleCreateProduct = async (product: InventoryProduct) => {
    if (supabase) {
      try {
        // Ensure we have a department id. If department name exists in state use it,
        // otherwise attempt to find it in DB or create it.
        let departmentId: string | undefined

        const localDept = departments.find((d) => d.name === product.department)
        if (localDept) {
          departmentId = localDept.id
        } else if (product.department) {
          // try to find in DB
          const { data: existing } = await supabase.from(departmentsTable).select('id,name').eq('name', product.department).limit(1).maybeSingle()
          if (existing && (existing as any).id) {
            departmentId = (existing as any).id
            // add to local state
            setDepartments((cur) => [...cur, existing as Department])
          } else {
            // create new department
            const { data: createdDept, error: deptError } = await supabase.from(departmentsTable).insert({ name: product.department, description: '' }).select('*').single()
            if (deptError) {
              setFormMessage(`No se pudo crear el departamento en Supabase: ${deptError.message}`)
              return false
            }
            departmentId = (createdDept as any).id
            setDepartments((cur) => [...cur, createdDept as Department])
          }
        }

        const payload: any = {
          name: product.name,
          active: true,
        }

        // price field name may vary in this Supabase schema
        if (dbSchema.priceIsSalePrice) {
          payload.sale_price = product.price
        } else {
          payload.price = product.price
        }

        // include category only when the remote products table supports it
        if (dbSchema.hasCategory && product.category) {
          payload.category = product.category
        }

        // department can be stored as id or as text
        if (dbSchema.departmentIsId) {
          if (departmentId) {
            payload.department_id = departmentId
          }
        } else {
          payload.department = product.department || ''
        }

        if (dbSchema.hasStock && typeof product.stock !== 'undefined') {
          payload.stock = product.stock
        }
        if (dbSchema.hasMin && typeof product.min !== 'undefined') {
          payload.min = product.min
        }

        const { data: inserted, error } = await supabase.from(productsTable).insert(payload).select('*').single()
        if (error) {
          setFormMessage(`No se pudo guardar en Supabase: ${error.message}`)
          return false
        }

        // Normalize inserted row to UI shape
        const mapped: InventoryProduct = {
          id: (inserted as any).id,
          name: (inserted as any).name,
          department: (inserted as any).department || (inserted as any).department_id || product.department || '',
          stock: Number((inserted as any).stock ?? product.stock ?? 0),
          min: Number((inserted as any).min ?? product.min ?? 0),
          price: Number((inserted as any).price ?? (inserted as any).sale_price ?? product.price ?? 0),
          category: (inserted as any).category ?? product.category ?? '',
        }

        setInventoryRows((currentRows) => [...currentRows, mapped])
        setFormMessage('Producto guardado en Supabase.')
        return true
      } catch (e: any) {
        setFormMessage(`Error inesperado: ${e.message}`)
        return false
      }
    }

    setInventoryRows((currentRows) => [...currentRows, product])
    setFormMessage('Producto guardado en modo local.')
    return true
  }

  const handleCreateDepartment = async (department: Department) => {
    if (supabase) {
      try {
        const { data: inserted, error } = await supabase.from(departmentsTable).insert({ name: department.name, description: department.description }).select('*').single()
        if (error) {
          setFormMessage(`No se pudo guardar en Supabase: ${error.message}`)
          return false
        }

        setDepartments((currentDepartments) => [...currentDepartments, inserted as Department])
        setFormMessage('Departamento guardado en Supabase.')
        return true
      } catch (e: any) {
        setFormMessage(`Error inesperado: ${e.message}`)
        return false
      }
    }

    setDepartments((currentDepartments) => [...currentDepartments, department])
    setFormMessage('Departamento guardado en modo local.')
    return true
  }

  return (
    <>
      <Head>
        <title>KDT POS - Inventario</title>
      </Head>

      <main className="pos-shell">
        <header className="topbar">
          <button className="brand-card" type="button" onClick={() => setActiveView('venta')}>
            <span className="brand-seal">Logo</span>
            <span className="brand-text">
              <strong>El Kilo De Trigo</strong>
              <small>panaderia</small>
            </span>
          </button>

          <label className="search-box" aria-label="Buscar producto">
            <span>Buscar</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar producto por nombre o codigo ...."
            />
          </label>

          <div className="topbar-actions">
            <button className="ghost-button" type="button">Imprimir Ticket</button>
            <button className="primary-button" type="button">Abrir Caja</button>

            <div className="account-wrapper">
              <button
                className={`account-button ${accountOpen ? 'is-open' : ''}`}
                type="button"
                onClick={() => setAccountOpen((isOpen) => !isOpen)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
              >
                <span className="avatar-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" role="img">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4.5 21c1.1-4.4 4-7 7.5-7s6.4 2.6 7.5 7" />
                  </svg>
                </span>
                <span className="cashier-name">
                  Cajero<br />Pedrito
                </span>
                <span className="chevron">v</span>
              </button>

              {accountOpen && (
                <div className="account-menu" role="menu">
                  <button
                    className={activeView === 'venta' ? 'active' : ''}
                    type="button"
                    onClick={() => handleOpenView('venta')}
                    role="menuitem"
                  >
                    <span>Venta</span>
                  </button>
                  <button
                    className={activeView === 'inventario' ? 'active' : ''}
                    type="button"
                    onClick={() => handleOpenView('inventario')}
                    role="menuitem"
                  >
                    <span>Inventario</span>
                  </button>
                  <button
                    className={activeView === 'ia' ? 'active' : ''}
                    type="button"
                    onClick={() => handleOpenView('ia')}
                    role="menuitem"
                  >
                    <span>Analista IA</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="workspace">
          <aside className="sidebar" aria-label="Categorias">
            {categories.map((category) => (
              <button
                key={category.id}
                className={`category-button ${activeCategory === category.id ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  setActiveCategory(category.id)
                  setActiveView('venta')
                }}
              >
                <span>{category.icon}</span>
                {category.label}
              </button>
            ))}
          </aside>

          {activeView === 'venta' ? (
            <SalesHome
              filteredProducts={filteredProducts}
              productCount={inventoryRows.length}
              ticketItems={ticketItems}
              ticketTotal={ticketTotal}
              onAddProduct={handleAddProduct}
              onClearTicket={() => setTicketItems([])}
            />
          ) : activeView === 'ia' ? (
            <AIAnalystHome
              inventoryRows={inventoryRows}
              departments={departments}
              aiMessages={aiMessages}
              aiInput={aiInput}
              isLoading={isAiLoading}
              onAiInputChange={setAiInput}
              onAiSubmit={handleAiSubmit}
            />
          ) : (
            <InventoryHome
              inventoryRows={inventoryRows}
              departments={departments}
              formMessage={formMessage}
              connectionStatus={connectionStatus}
              onCreateProduct={handleCreateProduct}
              onCreateDepartment={handleCreateDepartment}
            />
          )}
        </section>
      </main>
    </>
  )
}

function AIAnalystHome({ inventoryRows, departments, aiMessages, aiInput, isLoading, onAiInputChange, onAiSubmit }: AIAnalystHomeProps) {
  const lowStockItems = inventoryRows.filter((product) => product.stock <= product.min)
  const inventoryValue = inventoryRows.reduce((sum, product) => sum + product.price * product.stock, 0)
  const activeDepartments = departments.length

  return (
    <section className="content-panel ai-panel">
      <div className="panel-heading inventory-heading">
        <div>
          <h1>Asistente IA analista</h1>
          <p>Panel exclusivo para dueños y administradores</p>
        </div>
        <span className="ai-badge">Administrador / Dueño</span>
      </div>

      <div className="ai-hero">
        <div>
          <h2>Analiza ventas e inventario con lenguaje natural</h2>
          <p>Consulta datos en Supabase, revisa resúmenes diarios y recibe alertas inteligentes para actuar rápido.</p>
        </div>
        <div className="ai-chip-row">
          <span className="ai-chip">Chat conversacional</span>
          <span className="ai-chip">Resumen diario/semanal</span>
          <span className="ai-chip">Alertas de stock</span>
        </div>
      </div>

      <div className="ai-quick-actions">
        <button type="button" onClick={() => onAiInputChange('resumen de inventario')}>Resumen hoy</button>
        <button type="button" onClick={() => onAiInputChange('alertas de stock')}>Alertas</button>
        <button type="button" onClick={() => onAiInputChange('reporte semanal')}>Reporte semanal</button>
      </div>

      <div className="ai-kpis">
        <article>
          <span>Productos activos</span>
          <strong>{inventoryRows.length}</strong>
        </article>
        <article>
          <span>Departamentos</span>
          <strong>{activeDepartments}</strong>
        </article>
        <article>
          <span>Valor inventario</span>
          <strong>{formatCurrency(inventoryValue)}</strong>
        </article>
      </div>

      <div className="ai-grid">
        <div className="ai-card">
          <div className="ai-card-header">
            <h3>Alertas inteligentes</h3>
            <span>{lowStockItems.length} urgentes</span>
          </div>
          <ul className="ai-alert-list">
            {lowStockItems.length > 0 ? (
              lowStockItems.map((product) => (
                <li key={product.id}>
                  <strong>{product.name}</strong>
                  <small>Stock {product.stock} / Mínimo {product.min}</small>
                </li>
              ))
            ) : (
              <li>
                <strong>Sin alertas</strong>
                <small>No hay productos por debajo del stock mínimo.</small>
              </li>
            )}
          </ul>
        </div>

        <div className="ai-card ai-card-highlight">
          <div className="ai-card-header">
            <h3>Resumen ejecutivo</h3>
            <span>Supabase</span>
          </div>
          <p className="ai-summary-text">
            El sistema está conectado a los datos de inventario y departamentos en Supabase. Puedes pedir resúmenes diarios, semanales o revisar productos con bajo stock desde este panel.
          </p>
          <div className="ai-metric-pills">
            <span>Inventario en tiempo real</span>
            <span>Alertas inteligentes</span>
            <span>Reportes automáticos</span>
          </div>
        </div>
      </div>

      <div className="ai-chat-card">
        <div className="ai-card-header">
          <h3>Chat de analista</h3>
          <span>Tool calling / datos</span>
        </div>

        <div className="ai-chat-messages">
          {aiMessages.map((message, index) => (
            <div key={`${message.role}-${index}`} className={`ai-message ${message.role}`}>
              <strong>{message.role === 'assistant' ? 'Analista IA' : 'Tú'}</strong>
              <p>{message.content}</p>
            </div>
          ))}
        </div>

        <form className="ai-input-row" onSubmit={onAiSubmit}>
          <input
            value={aiInput}
            disabled={isLoading}
            onChange={(event) => onAiInputChange(event.target.value)}
            placeholder="Ejemplo: resume el inventario de hoy, revisa alertas o analiza ventas"
          />
          <button type="submit" disabled={isLoading}>
            {isLoading ? '...' : 'Enviar'}
          </button>
        </form>
      </div>
    </section>
  )
}

function SalesHome({ filteredProducts, productCount, ticketItems, ticketTotal, onAddProduct, onClearTicket }: SalesHomeProps) {
  return (
    <>
      <section className="content-panel sales-panel">
        <div className="panel-heading">
          <div>
            <h1>Todos los productos</h1>
            <p>{productCount} productos</p>
          </div>
        </div>

        <div className="products-grid">
          {filteredProducts.map((product) => (
            <button
              className="product-card"
              key={product.id}
              type="button"
              onClick={() => onAddProduct(product)}
            >
              <span className="product-image">Imagen de referencia</span>
              <span className="product-name">{product.name}</span>
              <strong>{formatCurrency(product.price)}</strong>
            </button>
          ))}
        </div>
      </section>

      <aside className="ticket-panel">
        <div className="ticket-header">
          <div>
            <h2>Venta actual</h2>
            <p>{ticketItems.length} productos agregados</p>
          </div>
          <button type="button" onClick={onClearTicket}>Limpiar</button>
        </div>

        {ticketItems.length === 0 ? (
          <div className="empty-ticket">
            <span>Ticket</span>
            <p>Selecciona productos para iniciar la venta.</p>
          </div>
        ) : (
          <div className="ticket-list">
            {ticketItems.map((item) => (
              <div className="ticket-item" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <small>Cantidad: {item.quantity}</small>
                </div>
                <span>{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="ticket-total">
          <span>Total</span>
          <strong>{formatCurrency(ticketTotal)}</strong>
        </div>
      </aside>
    </>
  )
}

function InventoryHome({
  inventoryRows,
  departments,
  formMessage,
  connectionStatus,
  onCreateProduct,
  onCreateDepartment,
}: InventoryHomeProps) {
  const [activeForm, setActiveForm] = useState<'product' | 'department' | null>(null)
  const [productForm, setProductForm] = useState<ProductForm>({
    ...emptyProductForm,
    department: initialDepartments[0].name,
  })
  const [departmentForm, setDepartmentForm] = useState<DepartmentForm>(emptyDepartmentForm)
  const [inventorySearch, setInventorySearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [localMessage, setLocalMessage] = useState('')

  useEffect(() => {
    if (departments.length && !departments.some((department) => department.name === productForm.department)) {
      setProductForm((currentForm) => ({ ...currentForm, department: departments[0].name }))
    }
  }, [departments, productForm.department])

  const lowStock = inventoryRows.filter((item) => item.stock <= item.min).length

  const filteredInventoryRows = useMemo(() => {
    const normalizedSearch = inventorySearch.toLowerCase().trim()

    return inventoryRows.filter((row) => {
      const matchesSearch =
        row.id.toLowerCase().includes(normalizedSearch) ||
        row.name.toLowerCase().includes(normalizedSearch) ||
        row.department.toLowerCase().includes(normalizedSearch)
      const matchesDepartment = departmentFilter === 'all' || row.department === departmentFilter

      return matchesSearch && matchesDepartment
    })
  }, [departmentFilter, inventoryRows, inventorySearch])

  const departmentsWithTotals = useMemo(() => {
    return departments.map((department) => ({
      ...department,
      productTotal: inventoryRows.filter((row) => row.department === department.name).length,
    }))
  }, [departments, inventoryRows])

  const handleOpenProductForm = () => {
    setLocalMessage('')
    setActiveForm('product')
  }

  const handleOpenDepartmentForm = () => {
    setLocalMessage('')
    setActiveForm('department')
  }

  const handleProductSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const newProduct = {
      id: productForm.id.trim() || buildCode('P', inventoryRows.length),
      name: productForm.name.trim(),
      department: productForm.department,
      stock: Number(productForm.stock),
      min: Number(productForm.min),
      price: Number(productForm.price),
      category: toSlug(productForm.department),
    }

    const productExists = inventoryRows.some((row) => row.id.toLowerCase() === newProduct.id.toLowerCase())

    if (productExists) {
      setLocalMessage('Ya existe un producto con ese codigo.')
      return
    }

    const created = await onCreateProduct(newProduct)

    if (!created) {
      return
    }

    setProductForm({ ...emptyProductForm, department: departments[0]?.name || '' })
    setActiveForm(null)
    setLocalMessage('')
  }

  const handleDepartmentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const newDepartmentName = departmentForm.name.trim()
    const departmentExists = departments.some(
      (department) => department.name.toLowerCase() === newDepartmentName.toLowerCase(),
    )

    if (departmentExists) {
      setLocalMessage('Ya existe un departamento con ese nombre.')
      return
    }

    const newDepartment = {
      id: buildCode('D', departments.length),
      name: newDepartmentName,
      description: departmentForm.description.trim() || 'Sin descripcion',
    }

    const created = await onCreateDepartment(newDepartment)

    if (!created) {
      return
    }

    setDepartmentForm(emptyDepartmentForm)
    setProductForm((currentForm) => ({ ...currentForm, department: newDepartment.name }))
    setActiveForm(null)
    setLocalMessage('')
  }

  return (
    <section className="content-panel inventory-panel">
      <div className="panel-heading inventory-heading">
        <div>
          <h1>Inventario</h1>
          <p>Productos y departamentos conectados al renderer de Electron.</p>
        </div>
        <div className="inventory-actions">
          <button className="ghost-button" type="button" onClick={handleOpenDepartmentForm}>Registrar departamento</button>
          <button className="primary-button" type="button" onClick={handleOpenProductForm}>Registrar producto</button>
        </div>
      </div>

      <div className="form-message">{connectionStatus}</div>
      {(formMessage || localMessage) && <div className="form-message">{localMessage || formMessage}</div>}

      {activeForm === 'product' && (
        <form className="inventory-form-card" onSubmit={handleProductSubmit}>
          <div className="form-title-row">
            <h2>Registrar producto</h2>
            <button type="button" onClick={() => setActiveForm(null)}>Cerrar</button>
          </div>

          <div className="form-grid">
            <label>
              Codigo
              <input
                value={productForm.id}
                onChange={(event) => setProductForm({ ...productForm, id: event.target.value })}
                placeholder="Automatico si lo dejas vacio"
              />
            </label>
            <label>
              Nombre del producto
              <input
                value={productForm.name}
                onChange={(event) => setProductForm({ ...productForm, name: event.target.value })}
                placeholder="Ej. Dona de chocolate"
                required
              />
            </label>
            <label>
              Departamento
              <select
                value={productForm.department}
                onChange={(event) => setProductForm({ ...productForm, department: event.target.value })}
                required
              >
                {departments.map((department) => (
                  <option key={department.id} value={department.name}>{department.name}</option>
                ))}
              </select>
            </label>
            <label>
              Stock
              <input
                type="number"
                min="0"
                value={productForm.stock}
                onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })}
                required
              />
            </label>
            <label>
              Stock minimo
              <input
                type="number"
                min="0"
                value={productForm.min}
                onChange={(event) => setProductForm({ ...productForm, min: event.target.value })}
                required
              />
            </label>
            <label>
              Precio
              <input
                type="number"
                min="0"
                step="0.01"
                value={productForm.price}
                onChange={(event) => setProductForm({ ...productForm, price: event.target.value })}
                required
              />
            </label>
          </div>

          <div className="form-actions">
            <button className="ghost-button" type="button" onClick={() => setActiveForm(null)}>Cancelar</button>
            <button className="primary-button" type="submit">Guardar producto</button>
          </div>
        </form>
      )}

      {activeForm === 'department' && (
        <form className="inventory-form-card" onSubmit={handleDepartmentSubmit}>
          <div className="form-title-row">
            <h2>Registrar departamento</h2>
            <button type="button" onClick={() => setActiveForm(null)}>Cerrar</button>
          </div>

          <div className="form-grid department-form-grid">
            <label>
              Nombre del departamento
              <input
                value={departmentForm.name}
                onChange={(event) => setDepartmentForm({ ...departmentForm, name: event.target.value })}
                placeholder="Ej. Bebidas"
                required
              />
            </label>
            <label>
              Descripcion
              <input
                value={departmentForm.description}
                onChange={(event) => setDepartmentForm({ ...departmentForm, description: event.target.value })}
                placeholder="Descripcion breve"
              />
            </label>
          </div>

          <div className="form-actions">
            <button className="ghost-button" type="button" onClick={() => setActiveForm(null)}>Cancelar</button>
            <button className="primary-button" type="submit">Guardar departamento</button>
          </div>
        </form>
      )}

      <div className="inventory-stats">
        <article>
          <span>Productos</span>
          <strong>{inventoryRows.length}</strong>
        </article>
        <article>
          <span>Stock bajo</span>
          <strong>{lowStock}</strong>
        </article>
        <article>
          <span>Departamentos</span>
          <strong>{departments.length}</strong>
        </article>
      </div>

      <div className="inventory-toolbar">
        <input
          value={inventorySearch}
          onChange={(event) => setInventorySearch(event.target.value)}
          placeholder="Buscar producto en inventario..."
        />
        <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}>
          <option value="all">Todos los departamentos</option>
          {departments.map((department) => (
            <option key={department.id} value={department.name}>{department.name}</option>
          ))}
        </select>
      </div>

      <div className="inventory-tables">
        <section className="inventory-table-section">
          <h2>Tabla de productos</h2>
          <div className="table-card">
            <table>
              <thead>
                <tr>
                  <th>Codigo</th>
                  <th>Producto</th>
                  <th>Departamento</th>
                  <th>Stock</th>
                  <th>Minimo</th>
                  <th>Precio</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredInventoryRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.id}</td>
                    <td>{row.name}</td>
                    <td>{row.department}</td>
                    <td>
                      <span className={row.stock <= row.min ? 'stock-pill warning' : 'stock-pill'}>
                        {row.stock}
                      </span>
                    </td>
                    <td>{row.min}</td>
                    <td>{formatCurrency(row.price)}</td>
                    <td>
                      <div className="row-actions">
                        <button type="button">Editar</button>
                        <button type="button">Cantidad</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="inventory-table-section">
          <h2>Tabla de departamentos</h2>
          <div className="table-card">
            <table className="departments-table">
              <thead>
                <tr>
                  <th>Codigo</th>
                  <th>Departamento</th>
                  <th>Descripcion</th>
                  <th>Productos</th>
                </tr>
              </thead>
              <tbody>
                {departmentsWithTotals.map((department) => (
                  <tr key={department.id}>
                    <td>{department.id}</td>
                    <td>{department.name}</td>
                    <td>{department.description}</td>
                    <td>
                      <span className="stock-pill">{department.productTotal}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </section>
  )
}
