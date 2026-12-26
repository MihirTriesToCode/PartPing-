-- Seed data: 15 Nagpur industrial organizations across Hingna MIDC, MIHAN,
-- Butibori, and Kalmeshwar, with realistic spare-parts inventory.
-- Note: `ST_MakePoint(longitude, latitude)` uses (lng, lat) order.

INSERT INTO public.organizations (
  id, owner_id, name, type, phone, address, location, industrial_area, verified
)
VALUES
  -- Hingna MIDC (5 orgs)
  (
    '10000000-0000-0000-0000-000000000001',
    NULL,
    'Vidarbha Precision Gears & Bearings',
    'dealer',
    '+919823011001',
    'Plot J-14, Hingna MIDC, Nagpur 440016',
    ST_SetSRID(ST_MakePoint(78.9918, 21.1182), 4326)::geography,
    'Hingna MIDC',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    NULL,
    'Nagpur Pneumatic & Hydraulic Works',
    'repair_shop',
    '+919823011002',
    'Plot E-42, Hingna MIDC, Nagpur 440016',
    ST_SetSRID(ST_MakePoint(78.9962, 21.1149), 4326)::geography,
    'Hingna MIDC',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    NULL,
    'Deccan Auto Forgings Pvt Ltd',
    'factory',
    '+919823011003',
    'Plot K-7, Hingna MIDC, Nagpur 440016',
    ST_SetSRID(ST_MakePoint(78.9885, 21.1195), 4326)::geography,
    'Hingna MIDC',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000004',
    NULL,
    'Shree Ganesh Switchgear & Automation',
    'dealer',
    '+919823011004',
    'Plot C-22, Hingna MIDC, Nagpur 440016',
    ST_SetSRID(ST_MakePoint(78.9991, 21.1128), 4326)::geography,
    'Hingna MIDC',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000005',
    NULL,
    'Central India Mill Stores',
    'dealer',
    '+919823011005',
    'Plot A-9, Hingna MIDC, Nagpur 440016',
    ST_SetSRID(ST_MakePoint(78.9944, 21.1161), 4326)::geography,
    'Hingna MIDC',
    false
  ),

  -- MIHAN (4 orgs)
  (
    '10000000-0000-0000-0000-000000000006',
    NULL,
    'MIHAN Aero-Tech Maintenance Hub',
    'repair_shop',
    '+919823011006',
    'Sector 12, MIHAN SEZ, Nagpur 441108',
    ST_SetSRID(ST_MakePoint(79.0488, 21.0558), 4326)::geography,
    'MIHAN',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000007',
    NULL,
    'Orange City Logistics & Cold Chain',
    'factory',
    '+919823011007',
    'Cargo Terminal Road, MIHAN, Nagpur 441108',
    ST_SetSRID(ST_MakePoint(79.0542, 21.0521), 4326)::geography,
    'MIHAN',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000008',
    NULL,
    'Satpura Controls & Sensors',
    'dealer',
    '+919823011008',
    'Plot S-19, MIHAN Non-SEZ, Nagpur 441108',
    ST_SetSRID(ST_MakePoint(79.0431, 21.0594), 4326)::geography,
    'MIHAN',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000009',
    NULL,
    'Wardha Road Drive & Belt House',
    'dealer',
    '+919823011009',
    'Khapri Naka, MIHAN Edge, Nagpur 441108',
    ST_SetSRID(ST_MakePoint(79.0510, 21.0612), 4326)::geography,
    'MIHAN',
    false
  ),

  -- Butibori (3 orgs)
  (
    '10000000-0000-0000-0000-000000000010',
    NULL,
    'Butibori Spinning & Textile Mills',
    'factory',
    '+919823011010',
    'Plot T-3, Butibori MIDC, Nagpur 441122',
    ST_SetSRID(ST_MakePoint(78.9912, 20.9234), 4326)::geography,
    'Butibori',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000011',
    NULL,
    'Mahakoshal Bearing & Seal Mart',
    'dealer',
    '+919823011011',
    'Plot B-28, Butibori MIDC, Nagpur 441122',
    ST_SetSRID(ST_MakePoint(78.9958, 20.9261), 4326)::geography,
    'Butibori',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000012',
    NULL,
    'Kaveri Motor Rewinding & Panel Repair',
    'repair_shop',
    '+919823011012',
    'Plot D-11, Butibori MIDC, Nagpur 441122',
    ST_SetSRID(ST_MakePoint(78.9875, 20.9208), 4326)::geography,
    'Butibori',
    true
  ),

  -- Kalmeshwar (3 orgs)
  (
    '10000000-0000-0000-0000-000000000013',
    NULL,
    'Kalmeshwar Agro-Extrusion Plant',
    'factory',
    '+919823011013',
    'Plot F-5, Kalmeshwar MIDC, Nagpur 441501',
    ST_SetSRID(ST_MakePoint(78.9181, 21.2314), 4326)::geography,
    'Kalmeshwar',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000014',
    NULL,
    'Narmada Industrial Spares',
    'dealer',
    '+919823011014',
    'Plot M-16, Kalmeshwar MIDC, Nagpur 441501',
    ST_SetSRID(ST_MakePoint(78.9219, 21.2289), 4326)::geography,
    'Kalmeshwar',
    true
  ),
  (
    '10000000-0000-0000-0000-000000000015',
    NULL,
    'Shakti CNC & Spindle Service',
    'repair_shop',
    '+919823011015',
    'Plot G-2, Kalmeshwar MIDC, Nagpur 441501',
    ST_SetSRID(ST_MakePoint(78.9145, 21.2340), 4326)::geography,
    'Kalmeshwar',
    false
  )
ON CONFLICT (id) DO NOTHING;

-- Listings across the 15 Nagpur organizations
INSERT INTO public.listings (
  id, org_id, name, category, specs, quantity, price, mode, source
)
VALUES
  -- Vidarbha Precision Gears & Bearings (Hingna MIDC)
  (
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'SKF 6205-2RS1 Deep Groove Ball Bearing',
    'Bearings',
    '{"brand": "SKF", "part_number": "6205-2RS1", "bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal": "2RS1"}'::jsonb,
    24,
    380.00,
    'sell',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    'SKF 6308-2Z Deep Groove Ball Bearing',
    'Bearings',
    '{"brand": "SKF", "part_number": "6308-2Z", "bore_mm": 40, "od_mm": 90, "width_mm": 23}'::jsonb,
    10,
    1150.00,
    'sell',
    'manual'
  ),

  -- Nagpur Pneumatic & Hydraulic Works (Hingna MIDC)
  (
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000002',
    'Festo VUVG-L14-M52-AT-G18-1H2L 5/2 Solenoid Valve',
    'Pneumatics & Valves',
    '{"brand": "Festo", "type": "5/2-way", "voltage": "24V DC", "port": "G1/8"}'::jsonb,
    6,
    2850.00,
    'both',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000002',
    'SMC SY5120-5LZD-01 5/2 Solenoid Valve 24V DC',
    'Pneumatics & Valves',
    '{"brand": "SMC", "type": "5/2-way", "voltage": "24V DC", "port": "1/8"}'::jsonb,
    4,
    2400.00,
    'sell',
    'manual'
  ),

  -- Deccan Auto Forgings Pvt Ltd (Hingna MIDC - factory spare stock)
  (
    '20000000-0000-0000-0000-000000000005',
    '10000000-0000-0000-0000-000000000003',
    'SKF 6205-2Z Bearing (Spare Store)',
    'Bearings',
    '{"brand": "SKF", "part_number": "6205-2Z", "bore_mm": 25, "od_mm": 52, "width_mm": 15}'::jsonb,
    5,
    360.00,
    'lend',
    'manual'
  ),

  -- Shree Ganesh Switchgear & Automation (Hingna MIDC)
  (
    '20000000-0000-0000-0000-000000000006',
    '10000000-0000-0000-0000-000000000004',
    'L&T MNX 25A 3-Pole Power Contactor (230V AC Coil)',
    'Switchgear & Contactors',
    '{"brand": "L&T", "series": "MNX", "current_a": 25, "poles": 3, "coil_v": "230V AC"}'::jsonb,
    14,
    1420.00,
    'sell',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000007',
    '10000000-0000-0000-0000-000000000004',
    'Schneider LC1D40A 40A 3P Contactor (415V AC)',
    'Switchgear & Contactors',
    '{"brand": "Schneider", "series": "TeSys D", "current_a": 40, "poles": 3, "coil_v": "415V AC"}'::jsonb,
    8,
    3100.00,
    'sell',
    'manual'
  ),

  -- Central India Mill Stores (Hingna MIDC)
  (
    '20000000-0000-0000-0000-000000000008',
    '10000000-0000-0000-0000-000000000005',
    'Fenner B-52 Classic V-Belt',
    'Belts & Drives',
    '{"brand": "Fenner", "profile": "B", "length_in": 52}'::jsonb,
    30,
    290.00,
    'sell',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000009',
    '10000000-0000-0000-0000-000000000005',
    'Fenner A-46 V-Belt',
    'Belts & Drives',
    '{"brand": "Fenner", "profile": "A", "length_in": 46}'::jsonb,
    22,
    210.00,
    'sell',
    'manual'
  ),

  -- MIHAN Aero-Tech Maintenance Hub (MIHAN)
  (
    '20000000-0000-0000-0000-000000000010',
    '10000000-0000-0000-0000-000000000006',
    'Omron E2B-M12KS04-WP-B1 Inductive Proximity Sensor',
    'Sensors & Automation',
    '{"brand": "Omron", "thread": "M12", "output": "PNP NO", "sensing_mm": 4, "voltage": "10-30V DC"}'::jsonb,
    9,
    1250.00,
    'both',
    'manual'
  ),

  -- Orange City Logistics & Cold Chain (MIHAN)
  (
    '20000000-0000-0000-0000-000000000011',
    '10000000-0000-0000-0000-000000000007',
    'Danfoss EVR 10 Solenoid Valve 230V AC',
    'Pneumatics & Valves',
    '{"brand": "Danfoss", "model": "EVR 10", "voltage": "230V AC", "port": "1/2"}'::jsonb,
    3,
    3600.00,
    'lend',
    'manual'
  ),

  -- Satpura Controls & Sensors (MIHAN)
  (
    '20000000-0000-0000-0000-000000000012',
    '10000000-0000-0000-0000-000000000008',
    'Pepperl+Fuchs NBB4-12GM50-E2 M12 Proximity Sensor',
    'Sensors & Automation',
    '{"brand": "Pepperl+Fuchs", "thread": "M12", "output": "PNP NO", "sensing_mm": 4}'::jsonb,
    15,
    1480.00,
    'sell',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000013',
    '10000000-0000-0000-0000-000000000008',
    'Siemens 3RT2026-1AP00 25A Contactor 230V AC',
    'Switchgear & Contactors',
    '{"brand": "Siemens", "current_a": 25, "poles": 3, "coil_v": "230V AC"}'::jsonb,
    11,
    1890.00,
    'sell',
    'manual'
  ),

  -- Wardha Road Drive & Belt House (MIHAN)
  (
    '20000000-0000-0000-0000-000000000014',
    '10000000-0000-0000-0000-000000000009',
    'Gates Hi-Power II B-52 V-Belt',
    'Belts & Drives',
    '{"brand": "Gates", "profile": "B", "length_in": 52}'::jsonb,
    18,
    340.00,
    'sell',
    'manual'
  ),

  -- Butibori Spinning & Textile Mills (Butibori)
  (
    '20000000-0000-0000-0000-000000000015',
    '10000000-0000-0000-0000-000000000010',
    'Fenner SPB-1800 Wedge V-Belt',
    'Belts & Drives',
    '{"brand": "Fenner", "profile": "SPB", "length_mm": 1800}'::jsonb,
    8,
    520.00,
    'both',
    'manual'
  ),

  -- Mahakoshal Bearing & Seal Mart (Butibori)
  (
    '20000000-0000-0000-0000-000000000016',
    '10000000-0000-0000-0000-000000000011',
    'SKF 6205-2RS1 Deep Groove Ball Bearing',
    'Bearings',
    '{"brand": "SKF", "part_number": "6205-2RS1", "bore_mm": 25, "od_mm": 52, "width_mm": 15, "seal": "2RS1"}'::jsonb,
    40,
    375.00,
    'sell',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000017',
    '10000000-0000-0000-0000-000000000011',
    'FAG 6206-2RSR Ball Bearing',
    'Bearings',
    '{"brand": "FAG", "part_number": "6206-2RSR", "bore_mm": 30, "od_mm": 62, "width_mm": 16}'::jsonb,
    16,
    490.00,
    'sell',
    'manual'
  ),

  -- Kaveri Motor Rewinding & Panel Repair (Butibori)
  (
    '20000000-0000-0000-0000-000000000018',
    '10000000-0000-0000-0000-000000000012',
    'L&T MNX 32A 3-Pole Contactor (415V AC)',
    'Switchgear & Contactors',
    '{"brand": "L&T", "series": "MNX", "current_a": 32, "poles": 3, "coil_v": "415V AC"}'::jsonb,
    7,
    1750.00,
    'both',
    'manual'
  ),

  -- Kalmeshwar Agro-Extrusion Plant (Kalmeshwar)
  (
    '20000000-0000-0000-0000-000000000019',
    '10000000-0000-0000-0000-000000000013',
    'Fenner B-58 V-Belt (Spare)',
    'Belts & Drives',
    '{"brand": "Fenner", "profile": "B", "length_in": 58}'::jsonb,
    6,
    310.00,
    'lend',
    'manual'
  ),

  -- Narmada Industrial Spares (Kalmeshwar)
  (
    '20000000-0000-0000-0000-000000000020',
    '10000000-0000-0000-0000-000000000014',
    'Janatics DS245SR61 5/2 Solenoid Valve 24V DC',
    'Pneumatics & Valves',
    '{"brand": "Janatics", "type": "5/2-way", "voltage": "24V DC", "port": "1/4"}'::jsonb,
    12,
    1650.00,
    'sell',
    'manual'
  ),
  (
    '20000000-0000-0000-0000-000000000021',
    '10000000-0000-0000-0000-000000000014',
    'SKF 6205-2RS1 Ball Bearing',
    'Bearings',
    '{"brand": "SKF", "part_number": "6205-2RS1", "bore_mm": 25, "od_mm": 52, "width_mm": 15}'::jsonb,
    14,
    390.00,
    'sell',
    'manual'
  ),

  -- Shakti CNC & Spindle Service (Kalmeshwar)
  (
    '20000000-0000-0000-0000-000000000022',
    '10000000-0000-0000-0000-000000000015',
    'Autonics PR12-4DP M12 Inductive Proximity Sensor',
    'Sensors & Automation',
    '{"brand": "Autonics", "thread": "M12", "output": "PNP NO", "sensing_mm": 4}'::jsonb,
    11,
    980.00,
    'both',
    'manual'
  )
ON CONFLICT (id) DO NOTHING;

-- Neutral PartPing Pickup Hubs (fictional relay counters across Nagpur belt)
INSERT INTO public.pickup_points (
  id, name, area, address, location, active
)
VALUES
  (
    '30000000-0000-0000-0000-000000000001',
    'PartPing Relay Hub — Hingna',
    'Hingna MIDC',
    'Unit 4, Central Service Block, Main MIDC Road, Hingna, Nagpur 440016',
    ST_SetSRID(ST_MakePoint(78.9936, 21.1167), 4326)::geography,
    true
  ),
  (
    '30000000-0000-0000-0000-000000000002',
    'PartPing Relay Hub — MIHAN',
    'MIHAN',
    'Counter B2, Cargo Service Arcade, Sector 11, MIHAN, Nagpur 441108',
    ST_SetSRID(ST_MakePoint(79.0488, 21.0558), 4326)::geography,
    true
  ),
  (
    '30000000-0000-0000-0000-000000000003',
    'PartPing Relay Hub — Butibori',
    'Butibori',
    'Bay 7, Logistics Plaza, Five-Star MIDC, Butibori, Nagpur 441122',
    ST_SetSRID(ST_MakePoint(78.9912, 20.9234), 4326)::geography,
    true
  ),
  (
    '30000000-0000-0000-0000-000000000004',
    'PartPing Relay Hub — Kalmeshwar',
    'Kalmeshwar',
    'Locker Room 2, MIDC Gate Complex, Kalmeshwar, Nagpur 441501',
    ST_SetSRID(ST_MakePoint(78.9181, 21.2314), 4326)::geography,
    true
  )
ON CONFLICT (id) DO NOTHING;
