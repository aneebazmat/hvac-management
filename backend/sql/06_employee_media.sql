-- =============================================================================
-- 06_employee_media.sql
-- Additive SQL Server table mapping employee profile pictures to dbo.MediaAsset
-- or external/static URLs without altering dbo.Employee.
-- =============================================================================

IF OBJECT_ID(N'dbo.EmployeeMedia', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.EmployeeMedia (
        EmployeeId INT NOT NULL
            CONSTRAINT PK_EmployeeMedia PRIMARY KEY CLUSTERED
            CONSTRAINT FK_EmployeeMedia_Employee FOREIGN KEY REFERENCES dbo.Employee(EmployeeId),
        MediaAssetId INT NULL
            CONSTRAINT FK_EmployeeMedia_MediaAsset FOREIGN KEY REFERENCES dbo.MediaAsset(MediaAssetId),
        ImageUrl NVARCHAR(500) NOT NULL,
        UpdatedAt DATETIME2(0) NOT NULL
            CONSTRAINT DF_EmployeeMedia_UpdatedAt DEFAULT SYSUTCDATETIME()
    );
END;
GO
