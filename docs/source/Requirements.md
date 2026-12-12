**Project Requirements and Domain Notes**

**Appliance and Brands**

“Air Conditioner Repair & Maintenance” means we need Ac table, a table to store service appointment

“Refrigerator Repair & Service” means we need a Refrigerator table

“Washing Machine Service” means we need Washing machine table

“Microwave Oven Repair” means we need microwave table

“Other Home Appliance Support”

| **Data Modeling Notes** |
| --- |

We can make a super type table that stores common properties and each of above things become subtype. We can also separate a product model or design from its unit. We also need to store which brand is this from for which we can use look up table as there would be small amount companies but they can be repeated a lot. 

Super type can properties such as product name, model & serial number, Price.

**Services & Orders**

“Air Conditioner Repair & Maintenance (Top Service)”

“Other Related Services

Preventive Maintenance Checks

Emergency Repair Support

Appliance Performance Optimization”

| **Data Modeling Notes** |
| --- |

We can a service type table to store which type of services we offer

Then a customer can book a visit and we can have multiple different service in an order so we make a table to store these. So we can have three table a service type, a service order or service request and a service assignment. 

Service table can have service name and its price, Service Request can include Customer and employee involved, products that were used, its start and end date. Service Assignment can have employee and when he is assigned and when he is expected to end.

**Customers**

We need a customer table to store customer related data since we can also have business customer and they have extra data that need to be stored we make inheritance relation here.

Customer can have name, phone number, address. While business customer would have business name as addition.

**Employee**

We need employee table and there are employees that are core of company and have a knowledge and access of app and data other are temporary based.

Employee would have name, phone number hire date and salary and his role or position in company.

**Inventory**

There is inventory of products and a location where they are stored. 

Location may include several properties such as its location and name, may be there can be more than one locations.

Inventory would have product its stores, its quantity and where.

**Supply**

We also have supplier of products and other things. Then we would have a table to store which things we bought from supplier.

Supplier would have name, and phone.

We alsp need to store information about thing we buy from them at which price, in which quantity.

**Finance & Money Flow**

We also need tables to store financial data mainly profit and expense. For profit we need sales. So three table profit, expense, sales. We also need to record money flow from where it comes from and where it goes so Money Flow table.

For sale we would have product, customer, employee stored. We also need date and total amount of sales as well as individual product sale amount and quantity.

Expense can have what caused expense and amount.

Profit similar can include source and type.

**1. Core Business Operations**

A local AC shop focuses on residential split/inverter units and small commercial setups across five key areas:

- **Field Services:** Seasonal master washing, installations/shifting, leak brazing, and gas charging (R32, R410A, R22).

- **Workshop Repairs:** Fixing DC inverter circuit boards (PCBs)—often damaged by voltage fluctuations—and replacing burnt compressors or fan motors.

- **Trading & Refurbishment:** Selling spare parts/consumables and buying faulty ACs in winter to repair and resell in summer.

- **Dispatch Management:** Coordinating two-person motorcycle teams (ustad and shagird) during high-volume summer heatwaves.

- **Off-Season Survival:** Pivoting to winter appliances (geysers, washing machines, refrigerators) and commercial maintenance contracts (mosques, banks, clinics).

**2. Daily Routine (Summer vs. Winter)**

- **Peak Summer (April–September):** Fast-paced, 12+ hour days split between morning installations/master services, afternoon rest/parts restocking, and late-night emergency

- "no-cooling" repairs.

- **Winter / Off-Season (November–February):** Slower pace focused on repairing geysers, servicing ACs used in heat mode, refurbishing second-hand ACs, and maintaining tools.

**3. Staffing & Workforce Model**

- **Hybrid Payroll:** Shops do not keep a full staff on fixed salaries year-round.

- **Permanent Core:** Only 1–3 essential staff (owner, lead technician, helper) stay year-round on modest fixed pay.

- **Seasonal Expansion:** During summer, shops hire daily-wage helpers (shagirds) and partner with freelance technicians (ustads) on a 50/50 or 60/40 commission split or per-job rate. Complex PCB repairs are outsourced to local electronics hubs (like Hall Road in Lahore).

**4. Shop Inventory (Stored Products)**

Shops stock four main categories to avoid delays during peak rush:

- **Installation Consumables:** Copper pipe rolls, insulation foam, drain pipes, outdoor wall brackets, wires, and wrapping tape.

- **Gases & Brazing:** Cylinders of R32, R410A, and R22, plus welding rods and flushing chemicals.

- **Fast-Moving Parts:** Running/fan capacitors, brass flare nuts, temperature sensors, fan motors, and universal remotes.

- **Major Units:** Spare compressors and refurbished second-hand ACs ready for summer resale.

- **Domain Background (From Discussion with A.I.)****5. Winter Inventory & Profit Strategy**

- **Bulk Buying Before March:** Because imported parts and gases spike in price once summer starts, owners use winter cash flow to buy copper rolls, gas cylinders, capacitors, and brackets in bulk at lower off-season rates.

- **Housekeeping:** Winter is also used to service vacuum pumps and pressure washers, organize small parts into labeled bins, and clear dead stock for scrap value.
