/** Supabase devuelve como mucho 1000 filas por consulta y no avisa de que faltan */
const PAGE = 1000

/** Pide todas las filas, de 1000 en 1000. La consulta tiene que ir ordenada sin empates (ej. por fecha y por id). */
export async function allPages<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<{ data: T[]; error: unknown }> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) return { data: [], error }
    const rows = (data as T[] | null) || []
    out.push(...rows)
    if (rows.length < PAGE) return { data: out, error: null }
  }
}
