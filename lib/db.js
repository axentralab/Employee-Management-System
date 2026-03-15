import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function readDB() {
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    const init = {
      users: [{
        id: 1, username: 'admin',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
        name: 'Admin', role: 'admin'
      }],
      employees: [
        { id: 1, name: 'Rahim Uddin',    role: 'Senior Cashier',   phone: '01711000001', salary: 15000, joinDate: '2024-01-15', active: true },
        { id: 2, name: 'Fatema Begum',   role: 'Sales Staff',      phone: '01711000002', salary: 12000, joinDate: '2024-02-01', active: true },
        { id: 3, name: 'Karim Mia',      role: 'Warehouse',        phone: '01711000003', salary: 13000, joinDate: '2024-01-20', active: true },
        { id: 4, name: 'Sumaiya Akter',  role: 'Accounts',         phone: '01711000004', salary: 14000, joinDate: '2024-03-10', active: true },
        { id: 5, name: 'Milon Hossain',  role: 'Delivery',         phone: '01711000005', salary: 11000, joinDate: '2024-04-05', active: true },
        { id: 6, name: 'Roksana Khatun', role: 'Customer Service', phone: '01711000006', salary: 12500, joinDate: '2024-02-20', active: true },
      ],
      attendance: [],
      qrTokens: [],      // { token, employeeId, type: 'entry'|'exit', createdAt, expiresAt, used }
      nextEmpId: 7,
      nextAttId: 1,
      nextQrId:  1,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(init, null, 2));
    return init;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

export function writeDB(data) {
  ensureDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}
