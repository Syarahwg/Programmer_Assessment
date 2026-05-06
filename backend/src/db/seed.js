require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const db = require('./database');

const sampleOrders = [
  {
    order_no: 'ORDER1234',
    customer_name: 'Ahmad',
    phone: '0123456789',
    address: 'No. 12, Jalan Sejuk, Shah Alam',
    problem_description: 'Unit not cooling',
    service_type: 'Repair',
    quoted_price: 150.00,
    assigned_technician: 'Ali',
    admin_notes: 'Customer prefers morning appointment',
    status: 'Assigned'
  },
  {
    order_no: 'ORDER1235',
    customer_name: 'Siti Rahimah',
    phone: '0198765432',
    address: 'No. 5, Jalan Damai, Petaling Jaya',
    problem_description: 'AC making loud noise during operation',
    service_type: 'Servicing',
    quoted_price: 80.00,
    assigned_technician: 'John',
    admin_notes: '',
    status: 'In Progress'
  },
  {
    order_no: 'ORDER1236',
    customer_name: 'Rajesh Kumar',
    phone: '0112233445',
    address: 'Unit 3A, Taman Maju, Subang Jaya',
    problem_description: 'New AC unit installation required for master bedroom',
    service_type: 'Installation',
    quoted_price: 450.00,
    assigned_technician: 'Bala',
    admin_notes: 'Customer has purchased the unit separately',
    status: 'Assigned'
  },
  {
    order_no: 'ORDER1237',
    customer_name: 'Lim Wei Ling',
    phone: '0167890123',
    address: 'No. 88, Jalan Harmoni, Klang',
    problem_description: 'Gas refill needed, unit not cold enough',
    service_type: 'Gas Refill',
    quoted_price: 120.00,
    assigned_technician: null,
    admin_notes: '',
    status: 'New'
  },
  {
    order_no: 'ORDER1238',
    customer_name: 'Faridah Binti Hassan',
    phone: '0134567890',
    address: 'No. 22, Lorong Bahagia, Ampang',
    problem_description: 'Annual cleaning and maintenance for 3 units',
    service_type: 'Cleaning',
    quoted_price: 210.00,
    assigned_technician: 'Yusoff',
    admin_notes: 'Three units: living room, master bedroom, second bedroom',
    status: 'Job Done'
  }
];

const insertOrder = db.prepare(`
  INSERT OR IGNORE INTO orders
    (order_no, customer_name, phone, address, problem_description,
     service_type, quoted_price, assigned_technician, admin_notes, status)
  VALUES
    (@order_no, @customer_name, @phone, @address, @problem_description,
     @service_type, @quoted_price, @assigned_technician, @admin_notes, @status)
`);

const seedAll = db.transaction((orders) => {
  let inserted = 0;
  for (const order of orders) {
    const result = insertOrder.run(order);
    if (result.changes > 0) inserted++;
  }
  return inserted;
});

const count = seedAll(sampleOrders);
console.log(`Seed complete: ${count} new order(s) inserted.`);
