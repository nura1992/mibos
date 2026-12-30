/* MANAB-IBO Phase 2 reference backend — seed dataset.
   Generated from the Phase 1 frontend DEMO fixtures (public/assets/js/store.js
   + MIBOS_DEMO_ACCOUNTS in config.js) so the API and the demo UI start from
   identical records. Demo passwords are stored only as scrypt hashes.
   In production this module is replaced by the Laravel database. */
'use strict';
const DB = {
  "paymentProviders": [
    {
      "id": "moniepoint",
      "label": "Moniepoint",
      "enabled": false,
      "note": "Awaiting backend configuration"
    },
    {
      "id": "paystack",
      "label": "Paystack",
      "enabled": false,
      "note": "Awaiting backend configuration"
    },
    {
      "id": "flutterwave",
      "label": "Flutterwave",
      "enabled": false,
      "note": "Awaiting backend configuration"
    },
    {
      "id": "ercaspay",
      "label": "ERCAS / ErcasPay",
      "enabled": false,
      "note": "Awaiting backend configuration"
    },
    {
      "id": "erranpay",
      "label": "ErranPay",
      "enabled": false,
      "note": "Subject to confirmed provider integration"
    }
  ],
  "categories": [
    "Dairy",
    "Grains",
    "Pantry",
    "Bakery",
    "Beverages",
    "Household"
  ],
  "brands": [
    "Harvest Fields",
    "Golden Grain",
    "Suncrest",
    "SweetLife",
    "In-House",
    "Morning Roast",
    "CleanWave",
    "Green Acres",
    "PureSpring"
  ],
  "units": [
    "Bottle",
    "Bag",
    "Jerrycan",
    "Pack",
    "Loaf",
    "Tub",
    "Crate",
    "Carton",
    "Piece",
    "Kg"
  ],
  "products": [
    {
      "id": "PRD-1001",
      "sku": "SUP-MIL-001",
      "name": "Fresh Whole Milk 1L",
      "category": "Dairy",
      "brand": "Harvest Fields",
      "unit": "Bottle",
      "cost": 780,
      "price": 1050,
      "stock": 142,
      "reorder": 30,
      "status": "active",
      "batch": "B-2412A",
      "expiry": "2027-03-15",
      "supplier": "Delta Foods Ltd"
    },
    {
      "id": "PRD-1002",
      "sku": "SUP-RIC-002",
      "name": "Premium Parboiled Rice 5kg",
      "category": "Grains",
      "brand": "Golden Grain",
      "unit": "Bag",
      "cost": 5400,
      "price": 6850,
      "stock": 64,
      "reorder": 20,
      "status": "active",
      "batch": "B-2411C",
      "expiry": "2027-09-01",
      "supplier": "Delta Foods Ltd"
    },
    {
      "id": "PRD-1003",
      "sku": "SUP-OIL-003",
      "name": "Vegetable Cooking Oil 5L",
      "category": "Pantry",
      "brand": "Suncrest",
      "unit": "Jerrycan",
      "cost": 8200,
      "price": 9800,
      "stock": 18,
      "reorder": 25,
      "status": "low_stock",
      "batch": "B-2501B",
      "expiry": "2028-01-20",
      "supplier": "Lagos Wholesale Co"
    },
    {
      "id": "PRD-1004",
      "sku": "SUP-SUG-004",
      "name": "Granulated Sugar 2kg",
      "category": "Pantry",
      "brand": "SweetLife",
      "unit": "Pack",
      "cost": 2100,
      "price": 2650,
      "stock": 95,
      "reorder": 30,
      "status": "active",
      "batch": "B-2502A",
      "expiry": "2027-12-10",
      "supplier": "Lagos Wholesale Co"
    },
    {
      "id": "PRD-1005",
      "sku": "SUP-BRD-005",
      "name": "Artisan Sourdough Loaf",
      "category": "Bakery",
      "brand": "In-House",
      "unit": "Loaf",
      "cost": 950,
      "price": 1600,
      "stock": 12,
      "reorder": 15,
      "status": "low_stock",
      "batch": "BK-1230",
      "expiry": "2026-12-31",
      "supplier": "Internal Production"
    },
    {
      "id": "PRD-1006",
      "sku": "SUP-COF-006",
      "name": "Roasted Ground Coffee 250g",
      "category": "Beverages",
      "brand": "Morning Roast",
      "unit": "Pack",
      "cost": 2900,
      "price": 4200,
      "stock": 0,
      "reorder": 10,
      "status": "out_of_stock",
      "batch": "B-2410F",
      "expiry": "2027-06-30",
      "supplier": "Bean & Co"
    },
    {
      "id": "PRD-1007",
      "sku": "SUP-DET-007",
      "name": "Liquid Laundry Detergent 2L",
      "category": "Household",
      "brand": "CleanWave",
      "unit": "Bottle",
      "cost": 2400,
      "price": 3250,
      "stock": 51,
      "reorder": 15,
      "status": "active",
      "batch": "B-2503D",
      "expiry": "2028-05-01",
      "supplier": "Apex Distributors"
    },
    {
      "id": "PRD-1008",
      "sku": "SUP-YOG-008",
      "name": "Greek Yogurt Plain 500g",
      "category": "Dairy",
      "brand": "Harvest Fields",
      "unit": "Tub",
      "cost": 1100,
      "price": 1550,
      "stock": 8,
      "reorder": 20,
      "status": "low_stock",
      "batch": "B-1220Y",
      "expiry": "2026-12-28",
      "supplier": "Delta Foods Ltd"
    },
    {
      "id": "PRD-1009",
      "sku": "SUP-EGG-009",
      "name": "Farm Fresh Eggs (30 ct)",
      "category": "Dairy",
      "brand": "Green Acres",
      "unit": "Crate",
      "cost": 4600,
      "price": 5800,
      "stock": 40,
      "reorder": 12,
      "status": "active",
      "batch": "B-1228E",
      "expiry": "2027-01-10",
      "supplier": "Green Acres Farm"
    },
    {
      "id": "PRD-1010",
      "sku": "SUP-WAT-010",
      "name": "Mineral Water 75cl (24 pack)",
      "category": "Beverages",
      "brand": "PureSpring",
      "unit": "Carton",
      "cost": 1750,
      "price": 2400,
      "stock": 83,
      "reorder": 20,
      "status": "active",
      "batch": "B-2501W",
      "expiry": "2028-01-01",
      "supplier": "Apex Distributors"
    },
    {
      "id": "PRD-1011",
      "sku": "SUP-BUT-011",
      "name": "Margarine Baking Block 500g",
      "category": "Bakery",
      "brand": "Golden Grain",
      "unit": "Pack",
      "cost": 1250,
      "price": 1700,
      "stock": 34,
      "reorder": 15,
      "status": "active",
      "batch": "B-2502M",
      "expiry": "2027-08-15",
      "supplier": "Lagos Wholesale Co"
    },
    {
      "id": "PRD-1012",
      "sku": "SUP-FLO-012",
      "name": "All-Purpose Flour 10kg",
      "category": "Bakery",
      "brand": "Golden Grain",
      "unit": "Bag",
      "cost": 8900,
      "price": 11200,
      "stock": 27,
      "reorder": 12,
      "status": "active",
      "batch": "B-2503FL",
      "expiry": "2027-10-10",
      "supplier": "Lagos Wholesale Co"
    }
  ],
  "warehouses": [
    {
      "id": "WH-01",
      "name": "Main Warehouse",
      "branch": "Ikeja Central",
      "type": "Primary",
      "bins": 24,
      "status": "active"
    },
    {
      "id": "WH-02",
      "name": "Ikeja Sales Floor",
      "branch": "Ikeja Central",
      "type": "Retail",
      "bins": 12,
      "status": "active"
    },
    {
      "id": "WH-03",
      "name": "Lekki Branch Store",
      "branch": "Lekki Phase 1",
      "type": "Retail",
      "bins": 10,
      "status": "active"
    },
    {
      "id": "WH-04",
      "name": "Cold Room",
      "branch": "Ikeja Central",
      "type": "Temperature Controlled",
      "bins": 6,
      "status": "active"
    }
  ],
  "customers": [
    {
      "id": "CUS-001",
      "name": "Adaeze Okafor",
      "phone": "+234 803 111 2233",
      "group": "Loyalty Gold",
      "points": 1240,
      "debt": 0,
      "purchases": 34,
      "status": "active"
    },
    {
      "id": "CUS-002",
      "name": "Bisi Adeyemi",
      "phone": "+234 806 444 5566",
      "group": "Wholesale",
      "points": 480,
      "debt": 84500,
      "purchases": 19,
      "status": "active"
    },
    {
      "id": "CUS-003",
      "name": "Chidi Nwosu",
      "phone": "+234 809 777 8899",
      "group": "Regular",
      "points": 210,
      "debt": 0,
      "purchases": 7,
      "status": "active"
    },
    {
      "id": "CUS-004",
      "name": "Folake Bankole",
      "phone": "+234 817 222 3344",
      "group": "Loyalty Silver",
      "points": 760,
      "debt": 12300,
      "purchases": 22,
      "status": "active"
    },
    {
      "id": "CUS-005",
      "name": "Ibrahim Musa",
      "phone": "+234 805 999 1122",
      "group": "Corporate",
      "points": 3050,
      "debt": 210000,
      "purchases": 41,
      "status": "active"
    }
  ],
  "suppliers": [
    {
      "id": "SUP-01",
      "name": "Delta Foods Ltd",
      "contact": "Tunde Balogun",
      "phone": "+234 802 555 0191",
      "category": "Dairy & Grains",
      "orders": 14,
      "balance": 185000,
      "status": "active"
    },
    {
      "id": "SUP-02",
      "name": "Lagos Wholesale Co",
      "contact": "Ngozi Eze",
      "phone": "+234 803 555 0822",
      "category": "Pantry & Baking",
      "orders": 22,
      "balance": 420000,
      "status": "active"
    },
    {
      "id": "SUP-03",
      "name": "Apex Distributors",
      "contact": "Segun Adebayo",
      "phone": "+234 806 555 0443",
      "category": "Household & Beverages",
      "orders": 9,
      "balance": 0,
      "status": "active"
    },
    {
      "id": "SUP-04",
      "name": "Green Acres Farm",
      "contact": "Maryam Yusuf",
      "phone": "+234 809 555 0774",
      "category": "Fresh Produce",
      "orders": 11,
      "balance": 64000,
      "status": "active"
    }
  ],
  "transactions": [
    {
      "id": "TXN-8841",
      "date": "2026-12-30 10:42",
      "ref": "POS-IK-00841",
      "type": "Sale",
      "branch": "Ikeja Central",
      "customer": "Adaeze Okafor",
      "amount": 18450,
      "payment": "Card",
      "status": "paid"
    },
    {
      "id": "TXN-8840",
      "date": "2026-12-30 10:18",
      "ref": "POS-IK-00840",
      "type": "Sale",
      "branch": "Ikeja Central",
      "customer": "Walk-in",
      "amount": 6250,
      "payment": "Cash",
      "status": "paid"
    },
    {
      "id": "TXN-8839",
      "date": "2026-12-30 09:55",
      "ref": "POS-LK-00392",
      "type": "Sale",
      "branch": "Lekki Phase 1",
      "customer": "Bisi Adeyemi",
      "amount": 47200,
      "payment": "Bank Transfer",
      "status": "paid"
    },
    {
      "id": "TXN-8838",
      "date": "2026-12-30 09:31",
      "ref": "POS-IK-00838",
      "type": "Sale",
      "branch": "Ikeja Central",
      "customer": "Chidi Nwosu",
      "amount": 9800,
      "payment": "Cash",
      "status": "pending"
    },
    {
      "id": "TXN-8837",
      "date": "2026-12-29 18:04",
      "ref": "POS-LK-00391",
      "type": "Sale",
      "branch": "Lekki Phase 1",
      "customer": "Folake Bankole",
      "amount": 23100,
      "payment": "Card",
      "status": "paid"
    },
    {
      "id": "TXN-8836",
      "date": "2026-12-29 16:47",
      "ref": "POS-IK-00836",
      "type": "Return",
      "branch": "Ikeja Central",
      "customer": "Adaeze Okafor",
      "amount": -2650,
      "payment": "Cash",
      "status": "completed"
    },
    {
      "id": "TXN-8835",
      "date": "2026-12-29 15:12",
      "ref": "POS-IK-00835",
      "type": "Sale",
      "branch": "Ikeja Central",
      "customer": "Ibrahim Musa",
      "amount": 86400,
      "payment": "Bank Transfer",
      "status": "paid"
    }
  ],
  "payments": [
    {
      "id": "PAY-5001",
      "date": "2026-12-30 10:42",
      "provider": "Moniepoint",
      "method": "Card",
      "ref": "MP-992014",
      "amount": 18450,
      "status": "confirmed",
      "branch": "Ikeja Central"
    },
    {
      "id": "PAY-5002",
      "date": "2026-12-30 09:55",
      "provider": "Paystack",
      "method": "Bank Transfer",
      "ref": "PSK-441820",
      "amount": 47200,
      "status": "confirmed",
      "branch": "Lekki Phase 1"
    },
    {
      "id": "PAY-5003",
      "date": "2026-12-30 09:31",
      "provider": "Moniepoint",
      "method": "Cash",
      "ref": "MP-992001",
      "amount": 9800,
      "status": "pending",
      "branch": "Ikeja Central"
    },
    {
      "id": "PAY-5004",
      "date": "2026-12-29 18:04",
      "provider": "Flutterwave",
      "method": "Card",
      "ref": "FLW-773129",
      "amount": 23100,
      "status": "confirmed",
      "branch": "Lekki Phase 1"
    }
  ],
  "salesTrend": {
    "labels": [
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun"
    ],
    "values": [
      412000,
      468500,
      395200,
      521800,
      604300,
      742900,
      558600
    ]
  },
  "branchPerformance": [
    {
      "name": "Ikeja Central",
      "sales": 2145600,
      "transactions": 412,
      "target": 92
    },
    {
      "name": "Lekki Phase 1",
      "sales": 1682400,
      "transactions": 318,
      "target": 84
    },
    {
      "name": "Yaba Express",
      "sales": 942700,
      "transactions": 205,
      "target": 67
    }
  ],
  "accounts": [
    {
      "role": "owner",
      "name": "Chinedu Eze",
      "email": "owner@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "16d823bc118f8e17482654eaabe7b08a",
      "passwordHash": "faa6af0a88f62a4766bba047bdab5b6c74da275ebcc6f7656c736b0187dc5c277431da5936d4dace04194cf3a52afa918025c78d0505a2e54590ce485dab19e8"
    },
    {
      "role": "director",
      "name": "Fatima Bello",
      "email": "director@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "c463e9ba1548149c23cc11f0d923438d",
      "passwordHash": "ee1c6cc54d062f33516ace75c8dc41e6869c03526f2a2333f2567c9ab5ac40137ff10cd842e80f87d2a7ffefafac61aced456525d76991d4c7607d959fd29bce"
    },
    {
      "role": "branch_manager",
      "name": "Tunde Balogun",
      "email": "branch.manager@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "76a319803c2e746f521349af170ab9b9",
      "passwordHash": "439e64dd62fcc0907d6a84d0d9b08ee0e15295a108b3d5322880e593b8366a6497fa14c05844c047ddd9dbf7f619ce0d86bc2a480639fe20ae1d9b2446e593f7"
    },
    {
      "role": "cashier",
      "name": "Funke Ade",
      "email": "cashier@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "fd19452de155c588d9991bd6dfb97213",
      "passwordHash": "ef1de9b6807d1222cb0dede81331df7f25b8956cea7ba4cdb93c7979205974eb242a1944adcc57e962e0b0bc53524b37dbe4736673acf4726875c24232808556"
    },
    {
      "role": "accountant",
      "name": "Ngozi Eze",
      "email": "accountant@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "e41ac7288b6620a6f4fb93f81233c399",
      "passwordHash": "916acab572e1d1b023b62d951694d2fb5a49d407034725a693674caa620380283617ea231492d5c3e21c4ab33bcb03152e5632ba0c2933551abdf271d4849208"
    },
    {
      "role": "inventory_controller",
      "name": "Halima Sule",
      "email": "inventory@demo.manabibo.com",
      "branch": "Main Warehouse",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "0e8468ea574d0f0474195fe2e2f1dcd2",
      "passwordHash": "17c2e23a666f4d0911f862c0dc6828cff9cb66539862f0ff99fbd1a81ead31757c5f513947d5967a9941bb7feeac58cd8f71cdd6161f13280dc561325ca07ec0"
    },
    {
      "role": "warehouse_manager",
      "name": "Emeka Obi",
      "email": "warehouse@demo.manabibo.com",
      "branch": "Main Warehouse",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "84e44125910ebeed9eda60107e6bd295",
      "passwordHash": "92b72a9b8bc0a37e6ff165ea95053b49bb35bd7870ec37ce7d92b56b735d4c4e4e5f5b03f8a1c952b996a24ba25207ff2bd0b85b6451cfd223a467e29710267b"
    },
    {
      "role": "procurement_officer",
      "name": "Ibrahim Musa",
      "email": "procurement@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "e86d787c8fdf06d2e01da6a6be1dd225",
      "passwordHash": "2b7237ca2aaa2fed1c1cf1cce3f45f2c391245921c02f95fecb1e58e357f80daa4568c3ea032112cee486b4c224555672be29ef62ab3fa50ed7bfa11a4bd1aef"
    },
    {
      "role": "marketer",
      "name": "Bisi Adeyemi",
      "email": "marketer@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "4d4e03341f5742f21cb9d48ec20aa37c",
      "passwordHash": "e94279aa01f659a98d1ab1eeec2b9693aad355b2147e431bab60a3e5f56cb5fa1537513a371249e9942bd284f248726caf0326f0b2a25860372aebcdfc1add2d"
    },
    {
      "role": "production_manager",
      "name": "Segun Adebayo",
      "email": "production@demo.manabibo.com",
      "branch": "Central Production Unit",
      "industry": "bakery",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "35fff83e5287f38049db52ff86449796",
      "passwordHash": "a4fa034acb5da15ab60a3cae9635538b1673a381f2ed851000154b0e439a17bc2460e5cf576e30f3eb067cc97a7a604ef01bfdc06fdbebd21713d47e535ccef8"
    },
    {
      "role": "delivery_operator",
      "name": "Maryam Yusuf",
      "email": "delivery@demo.manabibo.com",
      "branch": "Logistics Hub",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "7554d7ea6f209437c40d96e675f013d0",
      "passwordHash": "d56c46214aa3e3ffa3e07c864562079019bd7198a02983d91b5e038603fc79d70f09dafacfd35ef374b718536ae37963328bf9166c0f2006973efdfd2ac59793"
    },
    {
      "role": "auditor",
      "name": "Folake Bankole",
      "email": "auditor@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "5e0ee71297a0a9665fef0dbdbee7427d",
      "passwordHash": "f72ee4e3329ea83835ff2d9c370eff50a6b3c7ba4654fc0888002f25766d017e1943ea0980bae2ecb45896789c45f74a02f660f9cea39812b2b2518677af66af"
    },
    {
      "role": "super_admin",
      "name": "Manab Platform Admin",
      "email": "superadmin@demo.manabibo.com",
      "branch": "Manab Technologies (Platform)",
      "industry": "supermarket",
      "business": "Manab Technologies",
      "passwordSalt": "3436dd935ed528d242c452ccd8b764bd",
      "passwordHash": "a123627eb14f16405eecc491aa430690d95d41953b182db25f62796cadd90b247dd62beef04abf25b66788931b0d71b52f027ef581745c9d0c3be6f0bd27c6ea"
    }
  ]
};
module.exports = { DB };
