-- ============================================================================
-- 07_website_tables.sql
-- Additive website content tables so Blog, Customer Reviews, Contact Inquiries,
-- and Public Image Sliders live directly in SQL Server (zero static JSON files).
-- Safe & idempotent: never alters or drops existing tables.
-- ============================================================================

-- 1. Blog Articles (Dubai HVAC Insights)
IF OBJECT_ID(N'dbo.BlogPost', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BlogPost (
        BlogPostId INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_BlogPost PRIMARY KEY CLUSTERED,
        Slug NVARCHAR(180) NOT NULL
            CONSTRAINT UQ_BlogPost_Slug UNIQUE,
        Title NVARCHAR(180) NOT NULL,
        Excerpt NVARCHAR(400) NOT NULL,
        Content NVARCHAR(MAX) NOT NULL,
        Category NVARCHAR(60) NOT NULL,
        DubaiArea NVARCHAR(100) NOT NULL,
        Author NVARCHAR(100) NOT NULL,
        ReadTimeMinutes INT NOT NULL
            CONSTRAINT DF_BlogPost_ReadTime DEFAULT (5),
        IsPublished BIT NOT NULL
            CONSTRAINT DF_BlogPost_IsPublished DEFAULT (1),
        CreatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_BlogPost_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_BlogPost_UpdatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.BlogPost WHERE Slug = N'preparing-split-and-ducted-ac-for-dubai-48c-summer-peak')
BEGIN
    INSERT INTO dbo.BlogPost (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
    VALUES (
        N'preparing-split-and-ducted-ac-for-dubai-48c-summer-peak',
        N'Preparing Your Split & Ducted AC for Dubai''s 48°C Summer Peak',
        N'Essential coil chemical wash, capacitor testing, and static pressure checks before June heat pushes outdoor ambient temperatures past 48°C across Dubai Marina and JBR.',
        N'When daytime temperatures across Dubai Marina, JBR, and Palm Jumeirah climb above 45°C, residential and light-commercial air conditioning units operate near maximum thermal load for 16 to 20 hours every day.' + CHAR(10) + CHAR(10) +
        N'A neglected outdoor condenser coated in fine desert dust loses up to 28% heat-rejection capacity, driving compressor amp draw higher and tripping thermal overload relays during afternoon peaks.' + CHAR(10) + CHAR(10) +
        N'Our pre-summer preventive protocol includes: (1) high-pressure alkaline coil flushing of indoor evaporators and outdoor condensers, (2) checking dual-run capacitor microfarad tolerance within ±5%, (3) measuring subcooling and superheat against OEM charts, and (4) flushing condensate drain lines with anti-algae tablets to prevent ceiling leaks.' + CHAR(10) + CHAR(10) +
        N'Scheduling preventive service in March or April cuts emergency mid-July breakdown risk dramatically and keeps supply air temperatures between 11°C and 13°C at the diffuser.',
        N'Summer Prep', N'Dubai Marina & JBR', N'Engr. Tariq Al-Mansoori', 5, 1, '2026-04-02T09:00:00', '2026-04-02T09:00:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.BlogPost WHERE Slug = N'inverter-ac-and-dewa-savings-cutting-cooling-costs-in-uae-villas')
BEGIN
    INSERT INTO dbo.BlogPost (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
    VALUES (
        N'inverter-ac-and-dewa-savings-cutting-cooling-costs-in-uae-villas',
        N'Inverter AC & DEWA Savings: Cutting Cooling Costs by Up to 35% in UAE Villas',
        N'How T3 tropicalized Inverter compressors modulate speed at part load to slash peak DEWA slab tariffs in Arabian Ranches, Emirates Hills, and Mirdif.',
        N'Air conditioning accounts for roughly 60% to 70% of residential DEWA electricity bills during summer months in Dubai. Upgrading older fixed-speed T1/T3 reciprocating or rotary units to tropicalized T3 Inverter systems is one of the fastest-payback home upgrades available.' + CHAR(10) + CHAR(10) +
        N'Unlike non-inverter compressors that repeatedly draw 3x-4x locked-rotor startup current every 12 minutes, a variable-frequency DC Inverter ramps down to 30%-45% capacity once rooms stabilize at 23°C-24°C.' + CHAR(10) + CHAR(10) +
        N'Best practices for UAE homeowners: keep programmable thermostats at 24°C (each degree below 22°C increases consumption by roughly 7%), seal balcony sliding doors against hot humid infiltration, and verify ESMA 4-star or 5-star energy labels before installation.',
        N'Energy & DEWA', N'Arabian Ranches & Mirdif', N'Hana Siddiqui', 6, 1, '2026-04-10T10:30:00', '2026-04-10T10:30:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.BlogPost WHERE Slug = N'r32-vs-r410a-refrigerant-in-high-ambient-gulf-climates')
BEGIN
    INSERT INTO dbo.BlogPost (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
    VALUES (
        N'r32-vs-r410a-refrigerant-in-high-ambient-gulf-climates',
        N'R32 vs R410A Refrigerant in High-Ambient Gulf Climates',
        N'Comparing thermodynamic efficiency, compressor discharge temperature, GWP compliance, and safe charging practices for UAE technicians and facility managers.',
        N'Across Business Bay, Al Quoz, and Deira showrooms, R32 has steadily replaced R410A in modern Inverter split and cassette systems. R32 delivers roughly 10% higher volumetric cooling capacity and operates at one-third the Global Warming Potential (GWP 675 vs 2088).' + CHAR(10) + CHAR(10) +
        N'Because R32 is a single-component hydrofluorocarbon rather than a 50/50 zeotropic blend like R410A, technicians can top up or reclaim R32 in either vapor or liquid state without fractionation concerns—though mild flammability (A2L) requires calibrated digital scales and nitrogen purging during brazing.' + CHAR(10) + CHAR(10) +
        N'If your existing R22 or R410A unit suffers repeated coil pinholes, retrofitting components blindly is unsafe; always inspect compressor oil compatibility (POE vs mineral) and upgrade cleanly when coil fatigue sets in.',
        N'Technical Guide', N'Business Bay & Al Quoz', N'Bilal Ahmed', 7, 1, '2026-04-18T11:15:00', '2026-04-18T11:15:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.BlogPost WHERE Slug = N'chiller-vrf-and-ac-duct-cleaning-checklist-downtown-dubai')
BEGIN
    INSERT INTO dbo.BlogPost (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
    VALUES (
        N'chiller-vrf-and-ac-duct-cleaning-checklist-downtown-dubai',
        N'Chiller, VRF & AC Duct Cleaning Checklist for Downtown Dubai Apartments & Offices',
        N'Dubai Municipality indoor air quality guidelines: rotary brush duct sanitization, FCU drain tray disinfection, and VRF actuator diagnostics.',
        N'District cooling and VRF Fan Coil Units (FCUs) dominate high-rise towers in Downtown Dubai, DIFC, and Dubai Creek Harbour. While chilled water arrives cold from central plants, dirty blower wheels and bio-fouled FCU coils trap humidity and fine gypsum dust.' + CHAR(10) + CHAR(10) +
        N'Warning signs include musty odors on startup, uneven airflow between bedrooms, or black particulate dusting around supply grilles. Rotary negative-pressure HEPA vacuuming paired with Municipality-approved sanitization restores clean laminar airflow and protects occupants from respiratory allergens.' + CHAR(10) + CHAR(10) +
        N'We recommend duct sanitization every 18-24 months and quarterly FCU filter + drain pan servicing for occupied apartments and F&B outlets.',
        N'Commercial HVAC', N'Downtown Dubai & DIFC', N'Engr. Tariq Al-Mansoori', 5, 1, '2026-04-25T08:45:00', '2026-04-25T08:45:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.BlogPost WHERE Slug = N'why-ac-condensers-overheat-in-desert-dust-storms')
BEGIN
    INSERT INTO dbo.BlogPost (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
    VALUES (
        N'why-ac-condensers-overheat-in-desert-dust-storms',
        N'Why AC Condensers Overheat in Desert Dust Storms (And Fast Prevention)',
        N'Haboob sandstorms pack micro-silt deep into micro-channel condenser fins across JVC, Al Barsha, and Dubai Silicon Oasis. Learn safe rinse vs coil-clean steps.',
        N'After every spring Shamal wind or dust storm in JVC, Al Barsha, or Dubai South, emergency callouts spike for high-pressure trip codes (H3 / P4 / E1) and tripped outdoor breakers.' + CHAR(10) + CHAR(10) +
        N'Never blast high-pressure car-wash lances straight at delicate aluminum condenser fins—this bends fins shut permanently and worsens airflow. Instead, switch off power at the isolator, gently rinse from inside-out where accessible, and book a neutral-pH foaming coil treatment when grease and fine silt bake onto rooftop units.',
        N'Maintenance', N'JVC & Al Barsha', N'Zainab Qureshi', 4, 1, '2026-05-03T13:20:00', '2026-05-03T13:20:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.BlogPost WHERE Slug = N'annual-maintenance-contracts-vs-on-demand-hvac-callouts-dubai')
BEGIN
    INSERT INTO dbo.BlogPost (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
    VALUES (
        N'annual-maintenance-contracts-vs-on-demand-hvac-callouts-dubai',
        N'Annual Maintenance Contracts (AMC) vs On-Demand HVAC Callouts in Dubai',
        N'Cost breakdown for Palm Jumeirah villas and JLT offices: response SLAs, gas top-up inclusions, and priority summer dispatch.',
        N'For villa landlords in Palm Jumeirah or commercial clinics in JLT, an unscheduled August compressor or PCB failure can cost 3x the price of proactive seasonal inspections.' + CHAR(10) + CHAR(10) +
        N'A structured HVAC Annual Maintenance Contract bundles 3-4 scheduled deep services per year, priority 4-hour emergency dispatch, electrical contactor checks, and discounted OEM spare parts—keeping tenants comfortable and protecting asset resale value.',
        N'AMC & Guides', N'Palm Jumeirah & JLT', N'Hana Siddiqui', 4, 1, '2026-05-11T15:00:00', '2026-05-11T15:00:00'
    );
END;
GO

-- 2. Verified Customer Reviews
IF OBJECT_ID(N'dbo.CustomerReview', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CustomerReview (
        ReviewId INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_CustomerReview PRIMARY KEY CLUSTERED,
        CustomerName NVARCHAR(100) NOT NULL,
        LocationOrCompany NVARCHAR(150) NOT NULL,
        ServiceTag NVARCHAR(60) NOT NULL,
        Rating INT NOT NULL
            CONSTRAINT CK_CustomerReview_Rating CHECK (Rating BETWEEN 1 AND 5),
        Comment NVARCHAR(1000) NOT NULL,
        VerifiedCustomer BIT NOT NULL
            CONSTRAINT DF_CustomerReview_Verified DEFAULT (1),
        CreatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_CustomerReview_CreatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.CustomerReview WHERE CustomerName = N'Faisal Al-Suwaidi')
BEGIN
    INSERT INTO dbo.CustomerReview (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
    VALUES (
        N'Faisal Al-Suwaidi', N'Al Barsha Villa, Dubai', N'AC Installation', 5,
        N'Supplied and installed three 2.0 Ton T3 inverter split units before peak summer. Technicians pressure-tested every copper flare with dry nitrogen and logged OEM serial warranties on handover.',
        1, '2026-10-18T10:15:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.CustomerReview WHERE CustomerName = N'Engr. Kamran Qureshi')
BEGIN
    INSERT INTO dbo.CustomerReview (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
    VALUES (
        N'Engr. Kamran Qureshi', N'Gulf Electromechanical Contractors', N'Wholesale Supply', 5,
        N'Been sourcing wholesale R32 units, brass fittings, and copper tubing from them for years. Consistent warehouse availability, accurate invoicing, and quick dispatch even in July.',
        1, '2026-10-29T14:20:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.CustomerReview WHERE CustomerName = N'Dr. Nadia Mansoor')
BEGIN
    INSERT INTO dbo.CustomerReview (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
    VALUES (
        N'Dr. Nadia Mansoor', N'Al Noor Medical Clinic', N'Commercial AMC', 5,
        N'Their quarterly coil chemical wash, drain-line flushing, and airflow balancing completely stopped our lobby cassette AC from tripping during 47°C afternoons.',
        1, '2026-11-06T09:40:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.CustomerReview WHERE CustomerName = N'Tariq Mehmood')
BEGIN
    INSERT INTO dbo.CustomerReview (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
    VALUES (
        N'Tariq Mehmood', N'Industrial Area 13, Sharjah', N'Repair & Gas Refill', 5,
        N'Diagnosed a failing inverter outdoor fan capacitor and minor suction leak within an hour. Replaced only what was needed and charged exact standard shop rates.',
        1, '2026-11-19T16:10:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.CustomerReview WHERE CustomerName = N'Ayesha Khalid')
BEGIN
    INSERT INTO dbo.CustomerReview (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
    VALUES (
        N'Ayesha Khalid', N'Jumeirah Village Circle', N'Appliance Purchase', 5,
        N'Ordered two inverter split air conditioners through the online booking form. Same-day call confirmation and neat copper piping setup.',
        1, '2026-11-28T11:05:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.CustomerReview WHERE CustomerName = N'Salman Al-Mazrouei')
BEGIN
    INSERT INTO dbo.CustomerReview (CustomerName, LocationOrCompany, ServiceTag, Rating, Comment, VerifiedCustomer, CreatedAt)
    VALUES (
        N'Salman Al-Mazrouei', N'Mirdif Compound', N'Commercial AMC', 4,
        N'Dependable team with over a decade of hands-on HVAC experience. Always arrive with calibrated gauges and clean up thoroughly after duct grille cleaning.',
        1, '2026-12-04T13:30:00'
    );
END;
GO

-- 3. Contact Inquiries
IF OBJECT_ID(N'dbo.ContactInquiry', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ContactInquiry (
        InquiryId INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_ContactInquiry PRIMARY KEY CLUSTERED,
        FullName NVARCHAR(120) NOT NULL,
        Phone NVARCHAR(30) NOT NULL,
        Email NVARCHAR(150) NULL,
        DubaiArea NVARCHAR(80) NOT NULL
            CONSTRAINT DF_ContactInquiry_DubaiArea DEFAULT N'Dubai',
        Subject NVARCHAR(140) NOT NULL,
        Message NVARCHAR(2000) NOT NULL,
        Status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_ContactInquiry_Status DEFAULT N'New'
            CONSTRAINT CK_ContactInquiry_Status CHECK (Status IN (N'New', N'InReview', N'Resolved')),
        CreatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_ContactInquiry_CreatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.ContactInquiry WHERE FullName = N'Hamza Al-Rashid' AND Subject = N'VRF System Maintenance Quote')
BEGIN
    INSERT INTO dbo.ContactInquiry (FullName, Phone, Email, DubaiArea, Subject, Message, Status, CreatedAt)
    VALUES (
        N'Hamza Al-Rashid', N'+971-50-4418820', N'hamza.rashid@bayoffices.ae', N'Business Bay',
        N'VRF System Maintenance Quote',
        N'Requesting quarterly AMC proposal for 12 cassette indoor FCUs and two 8.0 Ton VRF outdoor modules on floor 9.',
        N'New', '2026-12-08T10:00:00'
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.ContactInquiry WHERE FullName = N'Sana Tariq' AND Subject = N'2.0 Ton Split AC Delivery')
BEGIN
    INSERT INTO dbo.ContactInquiry (FullName, Phone, Email, DubaiArea, Subject, Message, Status, CreatedAt)
    VALUES (
        N'Sana Tariq', N'+971-55-9182230', N'sana.t@home.ae', N'Jumeirah Village Circle',
        N'2.0 Ton Split AC Delivery',
        N'Please confirm same-week installation slot for two O General 2.0 Ton tropical inverter split ACs in JVC District 14.',
        N'InReview', '2026-12-09T14:30:00'
    );
END;
GO

-- 4. Website Hero / Showcase Image Slides (stored & linked in SQL Server)
IF OBJECT_ID(N'dbo.SiteSlide', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SiteSlide (
        SlideId INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_SiteSlide PRIMARY KEY CLUSTERED,
        PageKey NVARCHAR(40) NOT NULL,
        SortOrder INT NOT NULL
            CONSTRAINT DF_SiteSlide_SortOrder DEFAULT (1),
        MediaAssetId INT NULL
            CONSTRAINT FK_SiteSlide_MediaAsset FOREIGN KEY REFERENCES dbo.MediaAsset(MediaAssetId),
        ImageUrl NVARCHAR(500) NOT NULL,
        AltText NVARCHAR(200) NOT NULL,
        Badge NVARCHAR(80) NULL,
        Title NVARCHAR(180) NOT NULL,
        Subtitle NVARCHAR(300) NULL,
        IsActive BIT NOT NULL
            CONSTRAINT DF_SiteSlide_IsActive DEFAULT (1),
        UpdatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_SiteSlide_UpdatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO
