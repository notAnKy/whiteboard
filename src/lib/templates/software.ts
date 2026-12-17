import { arrow, COLORS, shape, table, text } from './build'
import type { Template } from './types'

/** An ER entity: its name, then one row per column ("PK id: int"). */
export function entity(x: number, y: number, name: string, columns: string[], width = 200) {
  return table(x, y, [width], [[name], ...columns.map((c) => [c])], { fillColor: COLORS.white })
}

function flowchart() {
  const start = shape('pill', 120, 0, 160, 50, 'Start', { fillColor: COLORS.green })
  const input = shape('parallelogram', 100, 90, 200, 60, 'Read input', { fillColor: COLORS.blue })
  const process = shape('rectangle', 100, 190, 200, 60, 'Process data', { fillColor: COLORS.blue })
  const valid = shape('diamond', 120, 290, 160, 100, 'Valid?', { fillColor: COLORS.yellow })
  const save = shape('rectangle', 100, 430, 200, 60, 'Save result', { fillColor: COLORS.blue })
  const error = shape('rectangle', 380, 310, 180, 60, 'Show error', { fillColor: COLORS.red })
  const end = shape('pill', 120, 530, 160, 50, 'End', { fillColor: COLORS.green })
  return [
    start,
    input,
    process,
    valid,
    save,
    error,
    end,
    arrow(start, input),
    arrow(input, process),
    arrow(process, valid),
    arrow(valid, save),
    text(210, 398, 'yes', { fontSize: 14 }),
    arrow(valid, error),
    text(300, 315, 'no', { fontSize: 14 }),
    // Back to reading input after an error: up from the error, into the input's right side.
    arrow(error, { x: input.x + input.width - 4, y: input.y + input.height / 2 }, { elbow: true }),
    arrow(save, end),
  ]
}

function erDiagram() {
  const customer = entity(0, 0, 'Customer', ['PK  id: int', 'name: text', 'email: text'])
  const order = entity(330, 0, 'Order', ['PK  id: int', 'FK  customer_id: int', 'created_at: date'])
  const product = entity(660, 0, 'Product', ['PK  id: int', 'name: text', 'price: decimal'])
  const item = entity(330, 380, 'OrderItem', ['PK  id: int', 'FK  order_id: int', 'FK  product_id: int', 'quantity: int'])
  // One customer has many orders; an order has many items; a product is in many items.
  const oneToMany = { start: 'bar' as const, end: 'crowfoot' as const, elbow: true }
  return [
    customer,
    order,
    product,
    item,
    arrow(customer, order, oneToMany),
    arrow(order, item, oneToMany),
    arrow(product, item, oneToMany),
  ]
}

function architecture() {
  const client = shape('rectangle', 0, 140, 170, 70, 'Web / mobile app', { fillColor: COLORS.blue })
  const balancer = shape('hexagon', 230, 140, 190, 70, 'Load balancer', { fillColor: COLORS.purple })
  const api1 = shape('rectangle', 480, 60, 170, 60, 'API server', { fillColor: COLORS.green })
  const api2 = shape('rectangle', 480, 230, 170, 60, 'API server', { fillColor: COLORS.green })
  const db = shape('cylinder', 740, 30, 150, 100, 'Database', { fillColor: COLORS.yellow })
  const cache = shape('cylinder', 740, 210, 150, 100, 'Cache', { fillColor: COLORS.red })
  const queue = shape('rectangle', 480, 380, 170, 60, 'Job queue', { fillColor: COLORS.panel })
  const worker = shape('rectangle', 960, 380, 150, 60, 'Worker', { fillColor: COLORS.green })
  return [
    client,
    balancer,
    api1,
    api2,
    db,
    cache,
    queue,
    worker,
    arrow(client, balancer),
    arrow(balancer, api1),
    arrow(balancer, api2),
    arrow(api1, db),
    arrow(api2, db),
    arrow(api1, cache),
    arrow(api2, cache),
    arrow(api2, queue),
    arrow(queue, worker),
    arrow(worker, db, { elbow: true }),
  ]
}

export const SOFTWARE_TEMPLATES: Template[] = [
  { id: 'flowchart', name: 'Flowchart', description: 'Start, input, steps, a decision and a loop back', category: 'Software', build: flowchart },
  { id: 'er', name: 'ER diagram', description: 'Database tables with keys and one-to-many links', category: 'Software', build: erDiagram },
  { id: 'architecture', name: 'System architecture', description: 'Clients, servers, databases, cache and a queue', category: 'Software', build: architecture },
]
