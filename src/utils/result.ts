/**
 * Wrapper type for values that could either be itself or an error string
 * @example
 * async function getTodos(): Promise<Result<Todo[]>> {
 *   const res = fetch(`api/todos`);
 *   if (res.ok) return Ok(res.data);
 *   return Err(res.error);
 * }
 * @example
 * async function createTodo(todo: Todo): Promise<Result> {
 *   const res = insertTodo(todo);
 *   if(res.ok) return Ok();
 *   return Err(res.error);
 * }
 */
export type Result<T = void, E = string> = { ok: true; data: T } | { ok: false; error: E };

/**
 * Generate an ok result with data
 */
// Overload 1: If T is void, allow no arguments
export function Ok(): Result<void, never>;
// Overload 2: If T is anything else, require the data argument
export function Ok<T>(data: T): Result<T, never>;
// Implementation
export function Ok<T = void, E = never>(data?: T): Result<T, E> {
  return { ok: true, data: data as T };
}

/**
 * Generate a not ok result with error
 */
export function Err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function extractDataOrUndefined(result: Result){
  
}
