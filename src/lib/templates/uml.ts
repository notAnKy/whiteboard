import { arrow, bottom, COLORS, group, line, mid, shape, table, text } from './build'
import type { Template } from './types'

/** A UML class: name, attributes and methods, as a three-row table. */
export function classBox(x: number, y: number, name: string, attributes: string, methods: string, width = 220) {
  return table(x, y, [width], [[name], [attributes], [methods]])
}

/** UML end node: a ring around a dot. */
export function endNode(cx: number, cy: number) {
  return group(
    shape('ellipse', cx - 15, cy - 15, 30, 30),
    shape('ellipse', cx - 9, cy - 9, 18, 18, '', { fillColor: COLORS.ink, strokeWidth: 1 }),
  )
}

/** UML start node: a filled dot. */
export function startNode(cx: number, cy: number) {
  return shape('ellipse', cx - 13, cy - 13, 26, 26, '', { fillColor: COLORS.ink, strokeWidth: 1 })
}

function classDiagram() {
  const user = classBox(0, 0, 'User', '- id: int\n- email: string\n- passwordHash: string', '+ logIn(): bool\n+ logOut(): void')
  const customer = classBox(0, 300, 'Customer', '- address: string\n- phone: string', '+ placeOrder(): Order')
  const order = classBox(360, 300, 'Order', '- id: int\n- date: Date\n- status: Status', '+ total(): Money')
  const line_ = classBox(720, 300, 'OrderLine', '- quantity: int', '+ subtotal(): Money')
  const product = classBox(720, 0, 'Product', '- name: string\n- price: Money', '+ inStock(): bool')
  const cy = (mid(customer).y + mid(order).y) / 2
  return [
    user,
    customer,
    order,
    line_,
    product,
    // Customer is a kind of User.
    arrow(customer, user, { end: 'triangle' }),
    // A customer places any number of orders.
    arrow(customer, order, { end: 'open' }),
    text(232, cy - 30, '1', { fontSize: 14 }),
    text(320, cy - 30, '0..*', { fontSize: 14 }),
    // An order is made of its lines (they don't exist without it).
    arrow(order, line_, { start: 'diamond', end: null }),
    // Each line is for one product.
    arrow(line_, product, { end: 'open' }),
    text(mid(line_).x + 8, bottom(product) + 14, '1', { fontSize: 14 }),
  ]
}

function sequenceDiagram() {
  const step = 230
  const lx = (i: number) => i * step + 80
  const names = ['Web app', 'API', 'Database']
  const top = 60
  const end = 520
  const els = []

  // Participants: a user (actor) and three systems, each with a dashed lifeline.
  els.push(shape('actor', lx(0) - 25, -45, 50, 95, 'User'))
  for (let i = 1; i <= 3; i++) els.push(shape('rectangle', lx(i) - 80, 0, 160, 50, names[i - 1], { fillColor: COLORS.blue }))
  for (let i = 0; i <= 3; i++) els.push(line([{ x: lx(i), y: top }, { x: lx(i), y: end }], { strokeColor: COLORS.grey, strokeStyle: 'dashed', strokeWidth: 1 }))

  // Activation bars: when each participant is busy.
  const bar = (i: number, from: number, to: number) =>
    shape('rectangle', lx(i) - 7, from, 14, to - from, '', { fillColor: COLORS.white, strokeWidth: 1.5 })
  els.push(bar(1, 100, 470), bar(2, 160, 410), bar(3, 220, 350))

  // Messages: solid arrows; replies: dashed, with open heads.
  const message = (from: number, to: number, y: number, label: string, reply = false) => {
    const dir = Math.sign(to - from)
    const x1 = lx(from) + (from === 0 ? 0 : 7 * dir)
    const x2 = lx(to) - (to === 0 ? 0 : 7 * dir)
    els.push(
      arrow({ x: x1, y }, { x: x2, y }, reply ? { strokeStyle: 'dashed', end: 'open', strokeWidth: 1.5 } : { strokeWidth: 1.5 }),
      text((x1 + x2) / 2, y - 24, label, { fontSize: 14, center: true }),
    )
  }
  message(0, 1, 110, '1. Log in')
  message(1, 2, 170, '2. POST /login')
  message(2, 3, 230, '3. Find user')
  message(3, 2, 340, 'user', true)
  message(2, 1, 400, 'token', true)
  message(1, 0, 460, 'Show dashboard', true)
  return els
}

function useCaseDiagram() {
  const boundary = shape('rectangle', 200, 0, 380, 500, '', { strokeColor: COLORS.grey })
  const title = text(216, 14, 'Online shop', { fontSize: 18 })
  const useCase = (y: number, label: string) => shape('ellipse', 280, y, 220, 70, label, { fillColor: COLORS.yellow })
  const browse = useCase(60, 'Browse products')
  const order = useCase(160, 'Place order')
  const pay = useCase(300, 'Pay')
  const manage = useCase(400, 'Manage products')
  const customer = shape('actor', 40, 140, 60, 110, 'Customer')
  const admin = shape('actor', 680, 340, 60, 110, 'Admin')
  const link = (a: typeof customer, b: typeof browse) => arrow(a, b, { end: null })
  return [
    boundary,
    title,
    browse,
    order,
    pay,
    manage,
    customer,
    admin,
    link(customer, browse),
    link(customer, order),
    link(admin, manage),
    // Placing an order always includes paying.
    arrow(order, pay, { strokeStyle: 'dashed', end: 'open', strokeWidth: 1.5 }),
    text(400, 252, '«include»', { fontSize: 14 }),
  ]
}

function activityDiagram() {
  const action = (x: number, y: number, label: string) => shape('rectangle', x, y, 200, 50, label, { fillColor: COLORS.green })
  const start = startNode(200, 0)
  const receive = action(100, 50, 'Receive order')
  const inStock = shape('diamond', 110, 140, 180, 90, 'In stock?', { fillColor: COLORS.yellow })
  const supplier = action(400, 160, 'Order from supplier')
  const pack = action(100, 280, 'Pack items')
  const fork = shape('rectangle', 60, 370, 280, 8, '', { fillColor: COLORS.ink, strokeWidth: 1 })
  const ship = action(-40, 420, 'Ship')
  const invoice = action(240, 420, 'Send invoice')
  const join = shape('rectangle', 60, 510, 280, 8, '', { fillColor: COLORS.ink, strokeWidth: 1 })
  const [ring, dot] = endNode(200, 570)
  return [
    start,
    receive,
    inStock,
    supplier,
    pack,
    fork,
    ship,
    invoice,
    join,
    ring,
    dot,
    arrow(start, receive),
    arrow(receive, inStock),
    arrow(inStock, pack),
    text(212, 238, 'yes', { fontSize: 14 }),
    arrow(inStock, supplier),
    text(300, 160, 'no', { fontSize: 14 }),
    arrow(supplier, pack),
    arrow(pack, fork),
    arrow({ x: 60, y: 378 }, ship, { elbow: true }),
    arrow({ x: 340, y: 378 }, invoice, { elbow: true }),
    arrow(ship, { x: 60, y: 510 }, { elbow: true }),
    arrow(invoice, { x: 340, y: 510 }, { elbow: true }),
    arrow(join, ring),
  ]
}

function stateMachine() {
  const state = (x: number, y: number, label: string, fill: string = COLORS.blue) =>
    shape('rectangle', x, y, 150, 60, label, { fillColor: fill })
  const start = startNode(0, 70)
  const idle = state(70, 40, 'Idle')
  const processing = state(330, 40, 'Processing')
  const done = state(590, 40, 'Done', COLORS.green)
  const failed = state(330, 220, 'Failed', COLORS.red)
  const [ring, dot] = endNode(665, 200)
  return [
    start,
    idle,
    processing,
    done,
    failed,
    ring,
    dot,
    arrow(start, idle),
    arrow(idle, processing),
    text(265, 42, 'submit', { fontSize: 14, center: true }),
    arrow(processing, done),
    text(525, 42, 'success', { fontSize: 14, center: true }),
    arrow(processing, failed),
    text(412, 160, 'error', { fontSize: 14 }),
    arrow(failed, idle, { elbow: true }),
    text(200, 228, 'retry', { fontSize: 14 }),
    arrow(done, ring),
  ]
}

export const UML_TEMPLATES: Template[] = [
  { id: 'uml-class', name: 'Class diagram', description: 'Classes with inheritance, association and composition', category: 'UML', build: classDiagram },
  { id: 'uml-sequence', name: 'Sequence diagram', description: 'Messages between a user and systems over time', category: 'UML', build: sequenceDiagram },
  { id: 'uml-use-case', name: 'Use case diagram', description: 'Actors, use cases and a system boundary', category: 'UML', build: useCaseDiagram },
  { id: 'uml-activity', name: 'Activity diagram', description: 'Actions, a decision, and parallel steps', category: 'UML', build: activityDiagram },
  { id: 'uml-state', name: 'State machine', description: 'States and the events that move between them', category: 'UML', build: stateMachine },
]
