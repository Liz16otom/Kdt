import type { NextApiRequest, NextApiResponse } from 'next'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  if (!supabaseUrl || !supabaseKey) {
    res.status(500).json({ answer: 'Falta la configuración de Supabase para el asistente.' })
    return
  }

  const { prompt } = req.body ?? {}
  if (!prompt || typeof prompt !== 'string') {
    res.status(400).json({ answer: 'Debes enviar una pregunta válida.' })
    return
  }

  try {
    const [departmentsResponse, productsResponse] = await Promise.all([
      fetch(`${supabaseUrl}/rest/v1/departments?select=id,name,description&order=name.asc`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: 'application/json',
        },
      }),
      fetch(`${supabaseUrl}/rest/v1/products?select=id,name,stock,min,price,department,category&order=name.asc`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          Accept: 'application/json',
        },
      }),
    ])

    const departments = await departmentsResponse.json()
    const products = await productsResponse.json()

    const departmentsList = Array.isArray(departments) ? departments : []
    const productsList = Array.isArray(products) ? products : []

    const lowStock = productsList.filter((product: any) => Number(product.stock ?? 0) <= Number(product.min ?? 0))
    const inventoryValue = productsList.reduce((sum: number, product: any) => sum + Number(product.price ?? 0) * Number(product.stock ?? 0), 0)
    const averageStock = productsList.length > 0
      ? productsList.reduce((sum: number, product: any) => sum + Number(product.stock ?? 0), 0) / productsList.length
      : 0

    const salesCandidates = ['sales', 'orders', 'tickets', 'transactions', 'sales_history', 'daily_sales']
    let salesData: any[] = []

    for (const table of salesCandidates) {
      try {
        const salesResponse = await fetch(`${supabaseUrl}/rest/v1/${table}?select=*`, {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
            Accept: 'application/json',
          },
        })

        if (!salesResponse.ok) {
          continue
        }

        const parsedSales = await salesResponse.json()
        if (Array.isArray(parsedSales) && parsedSales.length > 0) {
          salesData = parsedSales
          break
        }
      } catch {
        continue
      }
    }

    const salesTotal = salesData.reduce((sum: number, entry: any) => {
      const possibleValue = Number(entry.amount ?? entry.total ?? entry.sale_total ?? entry.price ?? entry.subtotal ?? 0)
      return sum + (Number.isFinite(possibleValue) ? possibleValue : 0)
    }, 0)

    const salesCount = salesData.length
    const averageTicket = salesCount > 0 ? salesTotal / salesCount : 0
    const dates = salesData
      .map((entry: any) => entry.created_at ?? entry.createdAt ?? entry.date ?? entry.sale_date ?? entry.sold_at)
      .filter(Boolean)

    const promptText = prompt.toLowerCase()
    let answer = ''

    if (promptText.includes('semana') || promptText.includes('semanal') || promptText.includes('reporte')) {
      answer = `Reporte semanal sugerido: hay ${productsList.length} productos activos y ${lowStock.length} alertas de stock. El valor estimado del inventario es ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(inventoryValue)}. El stock promedio por producto es ${Math.round(averageStock)} unidades.`
      if (salesCount > 0) {
        answer += ` Además, el historial de ventas reporta ${salesCount} registros con un total acumulado de ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(salesTotal)}.`
      }
    } else if (promptText.includes('resumen') || promptText.includes('summary')) {
      answer = `Resumen ejecutivo: hay ${productsList.length} productos activos en ${departmentsList.length} departamentos. El valor estimado del inventario es ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(inventoryValue)}. Hay ${lowStock.length} productos con stock bajo.`
      if (salesCount > 0) {
        answer += ` También se registraron ${salesCount} ventas con un total de ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(salesTotal)}.`
      }
    } else if (promptText.includes('alerta') || promptText.includes('stock') || promptText.includes('reponer')) {
      answer = lowStock.length > 0
        ? `Alertas detectadas: ${lowStock.map((product: any) => `${product.name} (stock ${product.stock}, mínimo ${product.min})`).join(', ')}.`
        : 'No se detectaron productos con stock bajo o por debajo del mínimo.'
    } else if (promptText.includes('venta') || promptText.includes('ventas') || promptText.includes('tendencia') || promptText.includes('caída') || promptText.includes('caida')) {
      if (salesCount > 0) {
        const recentTrend = dates.length > 1
          ? 'Se detectó historial de ventas suficiente para comparar periodos.'
          : 'Hay datos de ventas disponibles, aunque aún no hay suficiente historial para comparar tendencias.'
        answer = `El asistente encontró ${salesCount} registros de ventas con un total acumulado de ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(salesTotal)} y un ticket promedio de ${new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(averageTicket)}. ${recentTrend}`
      } else {
        answer = 'No hay un historial de ventas disponible en Supabase en este momento, pero el asistente sí puede analizar inventario y alertas de stock.'
      }
    } else {
      answer = 'Puedo ayudarte con resúmenes, reportes semanales, alertas de stock y análisis del inventario actual. Si existe una tabla de ventas en Supabase, también puedo hablar de ventas, ticket promedio y caídas inusuales.'
    }

    res.status(200).json({ answer })
  } catch (error: any) {
    res.status(502).json({ answer: `No pude consultar Supabase: ${error?.message ?? 'error desconocido'}` })
  }
}
