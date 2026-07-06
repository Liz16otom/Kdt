type QueryResult<T = any> = {
  data: T | null
  error: { message: string } | null
}

class QueryBuilder {
  private table: string
  private method = 'GET'
  private selectColumns = '*'
  private orderColumn?: string
  private ascending = true
  private filters: Array<{ column: string; value: string }> = []
  private limitValue?: number
  private returnSingle = false
  private payload?: unknown

  constructor(table: string) {
    this.table = table
  }

  select(columns: string) {
    this.selectColumns = columns
    return this
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderColumn = column
    this.ascending = options?.ascending ?? true
    return this
  }

  eq(column: string, value: string | number | boolean) {
    this.filters.push({ column, value: String(value) })
    return this
  }

  limit(value: number) {
    this.limitValue = value
    return this
  }

  maybeSingle() {
    this.returnSingle = true
    return this.execute()
  }

  single() {
    this.returnSingle = true
    return this.execute()
  }

  insert(payload: unknown) {
    this.method = 'POST'
    this.payload = payload
    return this
  }

  delete() {
    this.method = 'DELETE'
    return this
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected)
  }

  catch<TResult = never>(onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null) {
    return this.execute().catch(onrejected)
  }

  finally(onfinally?: (() => void) | null) {
    return this.execute().finally(onfinally)
  }

  private async execute(): Promise<QueryResult> {
    if (typeof window === 'undefined') {
      return { data: null, error: { message: 'Supabase proxy is only available in the browser renderer.' } }
    }

    const url = new URL(`/api/supabase/proxy?table=${encodeURIComponent(this.table)}`, window.location.origin)
    url.searchParams.set('select', this.selectColumns)

    if (this.orderColumn) {
      url.searchParams.set('order', `${this.orderColumn}.${this.ascending ? 'asc' : 'desc'}`)
    }

    for (const filter of this.filters) {
      url.searchParams.set(filter.column, `eq.${filter.value}`)
    }

    if (this.limitValue) {
      url.searchParams.set('limit', String(this.limitValue))
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }

    let response: Response
    try {
      response = await fetch(url.toString(), {
        method: this.method,
        headers,
        body: this.payload ? JSON.stringify(this.payload) : undefined,
      })
    } catch (error: any) {
      return {
        data: null,
        error: {
          message:
            error?.message ??
            'No se pudo conectar con el proxy local de Supabase. Revisa renderer/.env.local y que Next este levantado.',
        },
      }
    }

    const text = await response.text()
    let data: unknown = null
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = text
      }
    }

    if (!response.ok) {
      return {
        data: null,
        error: { message: data ? String(data) : response.statusText || 'Supabase request failed' },
      }
    }

    if (this.returnSingle && Array.isArray(data)) {
      return { data: data[0] ?? null, error: null }
    }

    return { data, error: null }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = {
  from(table: string) {
    return new QueryBuilder(table)
  },
}
