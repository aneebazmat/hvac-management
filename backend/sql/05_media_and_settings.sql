-- =============================================================================
-- 05_media_and_settings.sql
-- Additive SQL Server tables for binary image storage (VARBINARY(MAX)),
-- product image mappings, and persisted shop profile settings.
-- Safe & idempotent: never alters or drops existing tables.
-- =============================================================================

-- Binary image storage in SQL Server (PNG, JPEG, WEBP, GIF up to 4 MB)
IF OBJECT_ID(N'dbo.MediaAsset', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.MediaAsset (
        MediaAssetId INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_MediaAsset PRIMARY KEY CLUSTERED,
        FileName NVARCHAR(160) NOT NULL,
        MimeType NVARCHAR(60) NOT NULL
            CONSTRAINT CK_MediaAsset_MimeType CHECK (
                MimeType IN (N'image/png', N'image/jpeg', N'image/webp', N'image/gif')
            ),
        ByteSize INT NOT NULL
            CONSTRAINT CK_MediaAsset_ByteSize CHECK (ByteSize > 0 AND ByteSize <= 4194304),
        ImageData VARBINARY(MAX) NOT NULL,
        Sha256 CHAR(64) NOT NULL,
        UploadedByEmployeeId INT NULL
            CONSTRAINT FK_MediaAsset_Employee FOREIGN KEY REFERENCES dbo.Employee(EmployeeId),
        CreatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_MediaAsset_CreatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_MediaAsset_Sha256'
      AND object_id = OBJECT_ID(N'dbo.MediaAsset')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_MediaAsset_Sha256
    ON dbo.MediaAsset (Sha256, MimeType);
END;
GO

-- Maps each Product to a stored MediaAsset or static/external ImageUrl without altering dbo.Product
IF OBJECT_ID(N'dbo.ProductMedia', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductMedia (
        ProductId INT NOT NULL
            CONSTRAINT PK_ProductMedia PRIMARY KEY CLUSTERED
            CONSTRAINT FK_ProductMedia_Product FOREIGN KEY REFERENCES dbo.Product(ProductId),
        MediaAssetId INT NULL
            CONSTRAINT FK_ProductMedia_MediaAsset FOREIGN KEY REFERENCES dbo.MediaAsset(MediaAssetId),
        ImageUrl NVARCHAR(500) NOT NULL,
        UpdatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_ProductMedia_UpdatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO

-- Single-row persisted Shop Profile & Branding configuration (replaces local JSON storage)
IF OBJECT_ID(N'dbo.ShopProfileSetting', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ShopProfileSetting (
        SettingId TINYINT NOT NULL
            CONSTRAINT PK_ShopProfileSetting PRIMARY KEY CLUSTERED
            CONSTRAINT CK_ShopProfileSetting_Singleton CHECK (SettingId = 1),
        ShopName NVARCHAR(120) NOT NULL,
        Address NVARCHAR(300) NOT NULL,
        Phone NVARCHAR(40) NOT NULL,
        Email NVARCHAR(150) NOT NULL,
        MapEmbedUrl NVARCHAR(1000) NOT NULL,
        DefaultTaxRate DECIMAL(5,4) NOT NULL
            CONSTRAINT DF_ShopProfileSetting_DefaultTaxRate DEFAULT (0)
            CONSTRAINT CK_ShopProfileSetting_DefaultTaxRate CHECK (DefaultTaxRate >= 0 AND DefaultTaxRate <= 1),
        LogoUrl NVARCHAR(500) NOT NULL
            CONSTRAINT DF_ShopProfileSetting_LogoUrl DEFAULT (N''),
        ShopImageUrl NVARCHAR(500) NOT NULL
            CONSTRAINT DF_ShopProfileSetting_ShopImageUrl DEFAULT (N'/images/shop-showroom.jpg'),
        HeroImageUrl NVARCHAR(500) NOT NULL
            CONSTRAINT DF_ShopProfileSetting_HeroImageUrl DEFAULT (N'/images/hero-hvac.jpg'),
        UpdatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_ShopProfileSetting_UpdatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO
