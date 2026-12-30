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
      "passwordHash": "7f81a1e95ec3f74e76a6aee6efd59c30bf130690526e0417ffa6e3124349baae7f93f455229d28caa3c67aaababa4e72d935b96b4e1c86ccbe91fb2900287ef3"
    },
    {
      "role": "director",
      "name": "Fatima Bello",
      "email": "director@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "c463e9ba1548149c23cc11f0d923438d",
      "passwordHash": "9f1860ecfd168f3f9eb8d46bc7b0da9eb90102a6d6e493d9a90f96a5a197478e1ba0ec75005ec8b0613253e8acd8049b03f5bc7c94716d87de394a01aeada663"
    },
    {
      "role": "branch_manager",
      "name": "Tunde Balogun",
      "email": "branch.manager@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "76a319803c2e746f521349af170ab9b9",
      "passwordHash": "7d6baa4c8081931c801a12f263600226611157398a79881acba7adb0c0c9061cd76c6a82c8cb35f82860aa7bcbe773526f28e45928d2774b55371328e4e519a7"
    },
    {
      "role": "cashier",
      "name": "Funke Ade",
      "email": "cashier@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "fd19452de155c588d9991bd6dfb97213",
      "passwordHash": "cea95da0c909e788a7e47f641871768ffa686bfd8d86df42279ed3cc2a926e9edcaf515289418b88acac9888d52aebd7ebaef7f58074cb1e3095a9ce8b36ad33"
    },
    {
      "role": "accountant",
      "name": "Ngozi Eze",
      "email": "accountant@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "e41ac7288b6620a6f4fb93f81233c399",
      "passwordHash": "dc4696a644391378358a2c58917ae9838fffa2c8f1c3325cb1ff7c52b7d0133e008cc30720fe5be7768e3946e4ab4e778c75392ed69271356cd9b6d2e39112ac"
    },
    {
      "role": "inventory_controller",
      "name": "Halima Sule",
      "email": "inventory@demo.manabibo.com",
      "branch": "Main Warehouse",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "0e8468ea574d0f0474195fe2e2f1dcd2",
      "passwordHash": "8cb492dfc04a597fa6e1dca83f14f31d86c9d60979775c7ea2608279bbb4264587f2be16baaad7d4dc85cbd78f701f00255e01069c58b36af1891826e0321081"
    },
    {
      "role": "warehouse_manager",
      "name": "Emeka Obi",
      "email": "warehouse@demo.manabibo.com",
      "branch": "Main Warehouse",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "84e44125910ebeed9eda60107e6bd295",
      "passwordHash": "7818b09aff917eb8b346e1d2c3c0266317d2da2214530c94d57f6d4637b9b248c9fc10df5e48a2c12e1328c14498b54ef063de229904b1714b1f1f1d9442940c"
    },
    {
      "role": "procurement_officer",
      "name": "Ibrahim Musa",
      "email": "procurement@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "e86d787c8fdf06d2e01da6a6be1dd225",
      "passwordHash": "5f6daf17af2984e3131f092a8e38d6fdd0f6f2a680d31b8b454cc9fbb4d2e55b8281f63a20fb9c138c5b3886f4abe35f89ffb512ab92cb1b44f6284526137a3d"
    },
    {
      "role": "marketer",
      "name": "Bisi Adeyemi",
      "email": "marketer@demo.manabibo.com",
      "branch": "Ikeja Central",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "4d4e03341f5742f21cb9d48ec20aa37c",
      "passwordHash": "7400273d7560ba8975e7028110c0c7947d3d70471b6ec32fe3352df843d718bff8b9e83c059730bb0f771b74c17df9742035bb0bf76cf5297f61e7e8a32a781d"
    },
    {
      "role": "production_manager",
      "name": "Segun Adebayo",
      "email": "production@demo.manabibo.com",
      "branch": "Central Production Unit",
      "industry": "bakery",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "35fff83e5287f38049db52ff86449796",
      "passwordHash": "5cf9010fee63372d0463ec41df8caaac2b48ae668f4e8971a57a69f3e067c65d34746906a943b592bd6da0b4b305f2c0c34e8f1a4d967d191a1d8234c5ea6418"
    },
    {
      "role": "delivery_operator",
      "name": "Maryam Yusuf",
      "email": "delivery@demo.manabibo.com",
      "branch": "Logistics Hub",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "7554d7ea6f209437c40d96e675f013d0",
      "passwordHash": "258a785edeea06bf752da53dd793f690c9b73a94e933593d4f7fc5d40e3c8d819a790f6920a0a7e68a9e61653f512a6e6db664357235f915f983861089f711c7"
    },
    {
      "role": "auditor",
      "name": "Folake Bankole",
      "email": "auditor@demo.manabibo.com",
      "branch": "Head Office",
      "industry": "supermarket",
      "business": "Demo Enterprise Ltd",
      "passwordSalt": "5e0ee71297a0a9665fef0dbdbee7427d",
      "passwordHash": "59c3b7f8512ab41933b7fde6f50e042ffbaf6c54cb33dd638a21fba85ff9ff650e2b55e63fad9bcc07818e47d17e00a1fadc5805af291af2cc3dfa752e2a2a6b"
    },
    {
      "role": "super_admin",
      "name": "Manab Platform Admin",
      "email": "superadmin@demo.manabibo.com",
      "branch": "Manab Technologies (Platform)",
      "industry": "supermarket",
      "business": "Manab Technologies",
      "passwordSalt": "3436dd935ed528d242c452ccd8b764bd",
      "passwordHash": "26dd140afeb4ff9982e11adc432b77a0f4adc796129b338da896d5431cf4c49ca49b5ed8fc4d6bd11e00507ac07f0baf9e3d2a297e52e787736294daa8d670c5"
    },
    {
      "role": "branch_manager",
      "name": "Amina Bakare",
      "email": "bakery.manager@demo.manabibo.com",
      "branch": "Bakery Central",
      "industry": "bakery",
      "business": "Golden Crust Bakery Ltd",
      "passwordSalt": "86594b82a678263534057540f9935473",
      "passwordHash": "ed27d9c9557b5fcc524c1fa5bb3c2cac4b94036d46c2cbe6028a89bfbad7b039d96dd6439f448fdb3cfb03fb70095a0efb579b7d466c4978570fa9eabeeebbac"
    },
    {
      "role": "branch_manager",
      "name": "Chidi Okafor",
      "email": "wholesale.manager@demo.manabibo.com",
      "branch": "Distribution Hub",
      "industry": "wholesale",
      "business": "Wholesale & Distribution Ltd",
      "passwordSalt": "d0bc831daadf1b7e31a549b0bb0a3efc",
      "passwordHash": "8e0c610ded3decedbc3953a571483a5db92a4e9582f793f0ea4b7f5c3d422aac9d30621e7e0855094fd45aa5f633ca3550eeb37f747bd5417a800f2d1107204c"
    },
    {
      "role": "branch_manager",
      "name": "Zainab Bello",
      "email": "boutique.manager@demo.manabibo.com",
      "branch": "Boutique Flagship",
      "industry": "boutique",
      "business": "Boutique & Fashion Ltd",
      "passwordSalt": "4f4baa0848fa18db0235f9f619f47428",
      "passwordHash": "6ec835aa3a8de0cb4323a1970084d60037a2fc25535cc5dc5e367a8fa9b8c733d74a1e2cd852b8fbfb89a4599420979e1c8ee20be9583e4c9039b5bdb1dd48fc"
    },
    {
      "role": "branch_manager",
      "name": "Femi Adeyemi",
      "email": "factory.manager@demo.manabibo.com",
      "branch": "Factory Floor",
      "industry": "factory",
      "business": "Factory & Manufacturing Ltd",
      "passwordSalt": "0469e6f36eb839decc8c5d5293b40859",
      "passwordHash": "d888d1ef23e793a3ca9c33cb067471ee658dc568927268423ef603dbc2ee85136e0e64b43a36d2a68069631d4ea5245eba7e0495dfc3c34b0acd04747609e2bc"
    },
    {
      "role": "branch_manager",
      "name": "Aisha Musa",
      "email": "pharmacy.manager@demo.manabibo.com",
      "branch": "Pharmacy Central",
      "industry": "pharmacy",
      "business": "Pharmacy & Chemist Ltd",
      "passwordSalt": "bd691bed28b84b35c59b6552d68ca4f2",
      "passwordHash": "33480046f126e144ca7591bf8bbc888e769011d289bc55145bde7d70fef5c434ae81c451453d7e995f535f4436a36a8cf8495a5d8e1e247fea17568024b59277"
    }
  ]
};
module.exports = { DB };
