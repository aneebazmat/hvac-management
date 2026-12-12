USE [master]
GO
/****** Object:  Database [HVAC_Management]    Script Date: 02-Dec-26 8:02:59 PM ******/
CREATE DATABASE [HVAC_Management]
 CONTAINMENT = NONE
 ON  PRIMARY 
( NAME = N'HVAC_Management', FILENAME = N'D:\Software\MS Sql Server 25\MSSQL17.SQLEXPRESS05\MSSQL\DATA\HVAC_Management.mdf' , SIZE = 8192KB , MAXSIZE = UNLIMITED, FILEGROWTH = 65536KB )
 LOG ON 
( NAME = N'HVAC_Management_log', FILENAME = N'D:\Software\MS Sql Server 25\MSSQL17.SQLEXPRESS05\MSSQL\DATA\HVAC_Management_log.ldf' , SIZE = 8192KB , MAXSIZE = 2048GB , FILEGROWTH = 65536KB )
 WITH CATALOG_COLLATION = DATABASE_DEFAULT, LEDGER = OFF
GO
ALTER DATABASE [HVAC_Management] SET COMPATIBILITY_LEVEL = 170
GO
IF (1 = FULLTEXTSERVICEPROPERTY('IsFullTextInstalled'))
begin
EXEC [HVAC_Management].[dbo].[sp_fulltext_database] @action = 'enable'
end
GO
ALTER DATABASE [HVAC_Management] SET ANSI_NULL_DEFAULT OFF 
GO
ALTER DATABASE [HVAC_Management] SET ANSI_NULLS OFF 
GO
ALTER DATABASE [HVAC_Management] SET ANSI_PADDING OFF 
GO
ALTER DATABASE [HVAC_Management] SET ANSI_WARNINGS OFF 
GO
ALTER DATABASE [HVAC_Management] SET ARITHABORT OFF 
GO
ALTER DATABASE [HVAC_Management] SET AUTO_CLOSE OFF 
GO
ALTER DATABASE [HVAC_Management] SET AUTO_SHRINK OFF 
GO
ALTER DATABASE [HVAC_Management] SET AUTO_UPDATE_STATISTICS ON 
GO
ALTER DATABASE [HVAC_Management] SET CURSOR_CLOSE_ON_COMMIT OFF 
GO
ALTER DATABASE [HVAC_Management] SET CURSOR_DEFAULT  GLOBAL 
GO
ALTER DATABASE [HVAC_Management] SET CONCAT_NULL_YIELDS_NULL OFF 
GO
ALTER DATABASE [HVAC_Management] SET NUMERIC_ROUNDABORT OFF 
GO
ALTER DATABASE [HVAC_Management] SET QUOTED_IDENTIFIER OFF 
GO
ALTER DATABASE [HVAC_Management] SET RECURSIVE_TRIGGERS OFF 
GO
ALTER DATABASE [HVAC_Management] SET  DISABLE_BROKER 
GO
ALTER DATABASE [HVAC_Management] SET AUTO_UPDATE_STATISTICS_ASYNC OFF 
GO
ALTER DATABASE [HVAC_Management] SET DATE_CORRELATION_OPTIMIZATION OFF 
GO
ALTER DATABASE [HVAC_Management] SET TRUSTWORTHY OFF 
GO
ALTER DATABASE [HVAC_Management] SET ALLOW_SNAPSHOT_ISOLATION OFF 
GO
ALTER DATABASE [HVAC_Management] SET PARAMETERIZATION SIMPLE 
GO
ALTER DATABASE [HVAC_Management] SET READ_COMMITTED_SNAPSHOT OFF 
GO
ALTER DATABASE [HVAC_Management] SET HONOR_BROKER_PRIORITY OFF 
GO
ALTER DATABASE [HVAC_Management] SET RECOVERY SIMPLE 
GO
ALTER DATABASE [HVAC_Management] SET  MULTI_USER 
GO
ALTER DATABASE [HVAC_Management] SET PAGE_VERIFY CHECKSUM  
GO
ALTER DATABASE [HVAC_Management] SET DB_CHAINING OFF 
GO
ALTER DATABASE [HVAC_Management] SET FILESTREAM( NON_TRANSACTED_ACCESS = OFF ) 
GO
ALTER DATABASE [HVAC_Management] SET TARGET_RECOVERY_TIME = 60 SECONDS 
GO
ALTER DATABASE [HVAC_Management] SET DELAYED_DURABILITY = DISABLED 
GO
ALTER DATABASE [HVAC_Management] SET OPTIMIZED_LOCKING = OFF 
GO
ALTER DATABASE [HVAC_Management] SET ACCELERATED_DATABASE_RECOVERY = OFF  
GO
ALTER DATABASE [HVAC_Management] SET QUERY_STORE = ON
GO
ALTER DATABASE [HVAC_Management] SET QUERY_STORE (OPERATION_MODE = READ_WRITE, CLEANUP_POLICY = (STALE_QUERY_THRESHOLD_DAYS = 30), DATA_FLUSH_INTERVAL_SECONDS = 900, INTERVAL_LENGTH_MINUTES = 60, MAX_STORAGE_SIZE_MB = 1000, QUERY_CAPTURE_MODE = AUTO, SIZE_BASED_CLEANUP_MODE = AUTO, MAX_PLANS_PER_QUERY = 200, WAIT_STATS_CAPTURE_MODE = ON)
GO
USE [HVAC_Management]
GO
/****** Object:  Table [dbo].[AC]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[AC](
	[ProductId] [int] NOT NULL,
	[ACType] [nvarchar](50) NOT NULL,
	[CoolingCapacity] [decimal](5, 2) NOT NULL,
	[RefrigerantType] [nvarchar](10) NULL,
	[IsInverter] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Brand]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Brand](
	[BrandId] [int] IDENTITY(1,1) NOT NULL,
	[BrandName] [nvarchar](80) NOT NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[BrandId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[BrandName] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Category]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Category](
	[CategoryId] [int] IDENTITY(1,1) NOT NULL,
	[CategoryName] [nvarchar](80) NOT NULL,
	[Description] [nvarchar](250) NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[CategoryId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[CategoryName] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Customer]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Customer](
	[CustomerId] [int] IDENTITY(1,1) NOT NULL,
	[FirstName] [nvarchar](60) NOT NULL,
	[LastName] [nvarchar](60) NOT NULL,
	[Email] [nvarchar](150) NULL,
	[Phone] [nvarchar](25) NULL,
	[Address] [nvarchar](300) NULL,
	[Type] [nvarchar](20) NOT NULL,
	[IsActive] [bit] NULL,
PRIMARY KEY CLUSTERED 
(
	[CustomerId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Employee]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Employee](
	[EmployeeId] [int] IDENTITY(1,1) NOT NULL,
	[RoleId] [int] NOT NULL,
	[FirstName] [nvarchar](60) NOT NULL,
	[LastName] [nvarchar](60) NOT NULL,
	[Email] [nvarchar](150) NULL,
	[HireDate] [date] NOT NULL,
	[Salary] [decimal](12, 2) NOT NULL,
	[IsActive] [bit] NOT NULL,
	[CreatedAt] [datetime2](7) NOT NULL,
	[Type] [nvarchar](20) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[EmployeeId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[EmployeeAddress]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[EmployeeAddress](
	[AddressId] [int] IDENTITY(1,1) NOT NULL,
	[EmployeeId] [int] NOT NULL,
	[Address] [nvarchar](300) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[AddressId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[EmployeePhoneNumber]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[EmployeePhoneNumber](
	[PhoneId] [int] IDENTITY(1,1) NOT NULL,
	[EmployeeId] [int] NOT NULL,
	[PhoneNumber] [nvarchar](25) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PhoneId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Expense]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Expense](
	[ExpenseId] [int] IDENTITY(1,1) NOT NULL,
	[EmployeeId] [int] NOT NULL,
	[ExpenseCategory] [nvarchar](80) NOT NULL,
	[Amount] [decimal](12, 2) NOT NULL,
	[ExpenseDate] [datetime2](7) NULL,
	[Description] [nvarchar](300) NULL,
	[PaymentMethod] [nvarchar](30) NULL,
	[ReferenceNumber] [nvarchar](100) NULL,
PRIMARY KEY CLUSTERED 
(
	[ExpenseId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Inventory]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Inventory](
	[InventoryId] [int] IDENTITY(1,1) NOT NULL,
	[ProductId] [int] NOT NULL,
	[WarehouseId] [int] NOT NULL,
	[Quantity] [int] NOT NULL,
	[MinStockQuantity] [int] NOT NULL,
	[LastUpdatedAt] [datetime2](7) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[InventoryId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
 CONSTRAINT [UQ_ProductId_WarehouseId] UNIQUE NONCLUSTERED 
(
	[ProductId] ASC,
	[WarehouseId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[LoginEmployee]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[LoginEmployee](
	[EmployeeId] [int] NOT NULL,
	[Username] [nvarchar](255) NOT NULL,
	[PasswordHash] [nvarchar](255) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[EmployeeId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[Username] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Microwave]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Microwave](
	[ProductId] [int] NOT NULL,
	[VolumeCapacity] [int] NOT NULL,
	[PowerOutputWatts] [int] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Payment]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Payment](
	[PaymentId] [int] IDENTITY(1,1) NOT NULL,
	[Amount] [decimal](12, 2) NOT NULL,
	[PaymentMethod] [nvarchar](30) NOT NULL,
	[PaymentDirection] [nvarchar](20) NOT NULL,
	[PaymentDate] [datetime2](7) NOT NULL,
	[EmployeeResponsibleId] [int] NOT NULL,
	[ReferenceNumber] [nvarchar](100) NULL,
	[Type] [nvarchar](30) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PaymentId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Product]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Product](
	[ProductId] [int] IDENTITY(1,1) NOT NULL,
	[CategoryId] [int] NOT NULL,
	[BrandId] [int] NOT NULL,
	[ProductName] [nvarchar](150) NOT NULL,
	[Model] [nvarchar](80) NOT NULL,
	[UnitOfMeasure] [nvarchar](20) NOT NULL,
	[RetailPrice] [decimal](12, 2) NOT NULL,
	[WholeSalePrice] [decimal](12, 2) NOT NULL,
	[IsSerialTracked] [bit] NOT NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
 CONSTRAINT [UQ_BrandId_Model] UNIQUE NONCLUSTERED 
(
	[BrandId] ASC,
	[Model] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[ProductUnit]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ProductUnit](
	[ProductUnitId] [int] IDENTITY(1,1) NOT NULL,
	[ProductId] [int] NOT NULL,
	[SerialNumber] [nvarchar](30) NOT NULL,
	[UnitStatus] [nvarchar](20) NOT NULL,
	[WarrantyStartDate] [datetime2](7) NULL,
	[WarrantyEndDate] [datetime2](7) NULL,
	[IsPurchasedUnit] [bit] NOT NULL,
	[IsSoldUnit] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductUnitId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[SerialNumber] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Purchase]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Purchase](
	[PurchaseId] [int] IDENTITY(1,1) NOT NULL,
	[SupplierId] [int] NOT NULL,
	[WarehouseId] [int] NOT NULL,
	[EmployeeId] [int] NOT NULL,
	[PurchaseDate] [datetime2](7) NOT NULL,
	[SupplierInvoiceNumber] [nvarchar](80) NULL,
	[TotalAmount] [decimal](12, 2) NOT NULL,
	[Status] [nvarchar](20) NOT NULL,
	[Remarks] [nvarchar](300) NULL,
	[CreatedAt] [datetime2](7) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PurchaseId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[PurchaseDetail]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[PurchaseDetail](
	[PurchaseDetailId] [int] IDENTITY(1,1) NOT NULL,
	[PurchaseId] [int] NOT NULL,
	[ProductId] [int] NOT NULL,
	[Quantity] [int] NOT NULL,
	[UnitCost] [decimal](12, 2) NOT NULL,
	[Subtotal] [decimal](12, 2) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PurchaseDetailId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[PurchasedUnit]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[PurchasedUnit](
	[ProductUnitId] [int] NOT NULL,
	[PurchaseDetailId] [int] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductUnitId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[PurchasePayment]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[PurchasePayment](
	[PaymentId] [int] NOT NULL,
	[PurchaseId] [int] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PaymentId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Refrigerator]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Refrigerator](
	[ProductId] [int] NOT NULL,
	[StorageCapacity] [int] NOT NULL,
	[IsInverter] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Role]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Role](
	[RoleId] [int] IDENTITY(1,1) NOT NULL,
	[RoleName] [nvarchar](50) NOT NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[RoleId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[RoleName] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Sale]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Sale](
	[SaleId] [int] IDENTITY(1,1) NOT NULL,
	[CustomerId] [int] NOT NULL,
	[WarehouseId] [int] NOT NULL,
	[EmployeeId] [int] NOT NULL,
	[SaleDate] [datetime2](7) NOT NULL,
	[SaleType] [nvarchar](80) NOT NULL,
	[Subtotal] [decimal](12, 2) NOT NULL,
	[DiscountAmount] [decimal](12, 2) NOT NULL,
	[TaxAmount] [decimal](12, 2) NOT NULL,
	[TotalAmount] [decimal](12, 2) NOT NULL,
	[Status] [nvarchar](20) NOT NULL,
	[Remarks] [nvarchar](300) NULL,
PRIMARY KEY CLUSTERED 
(
	[SaleId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[SaleDetail]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[SaleDetail](
	[SaleDetailId] [int] IDENTITY(1,1) NOT NULL,
	[SaleId] [int] NOT NULL,
	[ProductId] [int] NOT NULL,
	[Quantity] [int] NOT NULL,
	[UnitPrice] [decimal](12, 2) NOT NULL,
	[Subtotal] [decimal](12, 2) NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[SaleDetailId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[SalePayment]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[SalePayment](
	[PaymentId] [int] NOT NULL,
	[SaleId] [int] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PaymentId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[ServiceAssignment]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ServiceAssignment](
	[ServiceAssignmentId] [int] IDENTITY(1,1) NOT NULL,
	[ServiceOrderId] [int] NOT NULL,
	[EmployeeId] [int] NOT NULL,
	[AssignedDate] [datetime2](7) NOT NULL,
	[CompletionDate] [datetime2](7) NULL,
	[AssignmentStatus] [nvarchar](20) NOT NULL,
	[Remarks] [nvarchar](500) NULL,
PRIMARY KEY CLUSTERED 
(
	[ServiceAssignmentId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[ServiceOrder]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ServiceOrder](
	[ServiceOrderId] [int] IDENTITY(1,1) NOT NULL,
	[CustomerId] [int] NOT NULL,
	[ProductUnitId] [int] NULL,
	[ServiceTypeId] [int] NOT NULL,
	[CreatedByEmployeeId] [int] NULL,
	[OrderDate] [datetime2](7) NOT NULL,
	[ScheduleDate] [datetime2](7) NULL,
	[ServiceAddress] [nvarchar](300) NOT NULL,
	[Status] [nvarchar](20) NOT NULL,
	[ServiceCharges] [decimal](12, 2) NOT NULL,
	[ProblemDescription] [nvarchar](1000) NULL,
	[CompletionNotes] [nvarchar](1000) NULL,
	[WarrantyExpiryDate] [datetime2](7) NULL,
PRIMARY KEY CLUSTERED 
(
	[ServiceOrderId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[ServiceOrderPayment]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ServiceOrderPayment](
	[PaymentId] [int] NOT NULL,
	[ServiceOrderId] [int] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[PaymentId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[ServiceType]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ServiceType](
	[ServiceTypeId] [int] IDENTITY(1,1) NOT NULL,
	[ServiceName] [nvarchar](80) NOT NULL,
	[Description] [nvarchar](250) NULL,
	[DefaultCharges] [decimal](12, 2) NOT NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ServiceTypeId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[ServiceName] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[SoldUnit]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[SoldUnit](
	[ProductUnitId] [int] NOT NULL,
	[SaleDetailId] [int] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductUnitId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[StockMovement]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[StockMovement](
	[MovementId] [int] IDENTITY(1,1) NOT NULL,
	[WarehouseId] [int] NOT NULL,
	[ProductId] [int] NOT NULL,
	[EmployeeResponsibleId] [int] NOT NULL,
	[MovementType] [nvarchar](30) NOT NULL,
	[Quantity] [int] NOT NULL,
	[MovementDate] [datetime2](7) NOT NULL,
	[CauseType] [nvarchar](30) NULL,
	[CauseId] [int] NULL,
	[Remarks] [nvarchar](300) NULL,
PRIMARY KEY CLUSTERED 
(
	[MovementId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Supplier]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Supplier](
	[SupplierId] [int] IDENTITY(1,1) NOT NULL,
	[SupplierName] [nvarchar](100) NOT NULL,
	[ContactPersonName] [nvarchar](120) NULL,
	[Phone] [nvarchar](25) NOT NULL,
	[Email] [nvarchar](120) NULL,
	[Address] [nvarchar](200) NULL,
	[TaxOrRegistrationNumber] [nvarchar](60) NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[SupplierId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[SupplierName] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[Warehouse]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[Warehouse](
	[WarehouseId] [int] IDENTITY(1,1) NOT NULL,
	[WarehouseName] [nvarchar](100) NOT NULL,
	[WarehouseLocation] [nvarchar](250) NULL,
	[IsActive] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[WarehouseId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY],
UNIQUE NONCLUSTERED 
(
	[WarehouseName] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[WashingMachine]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[WashingMachine](
	[ProductId] [int] NOT NULL,
	[LoadCapacity] [decimal](5, 2) NOT NULL,
	[IsInverter] [bit] NOT NULL,
PRIMARY KEY CLUSTERED 
(
	[ProductId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
/****** Object:  Table [dbo].[WholeSaleCustomer]    Script Date: 02-Dec-26 8:03:00 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[WholeSaleCustomer](
	[CustomerId] [int] NOT NULL,
	[BusinessName] [nvarchar](255) NOT NULL,
	[TaxOrRegistrationNumber] [nvarchar](255) NULL,
PRIMARY KEY CLUSTERED 
(
	[CustomerId] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]
GO
ALTER TABLE [dbo].[AC] ADD  DEFAULT ((1)) FOR [IsInverter]
GO
ALTER TABLE [dbo].[Brand] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Category] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Customer] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Employee] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Employee] ADD  DEFAULT (getdate()) FOR [CreatedAt]
GO
ALTER TABLE [dbo].[Expense] ADD  DEFAULT ((0)) FOR [Amount]
GO
ALTER TABLE [dbo].[Expense] ADD  DEFAULT (getdate()) FOR [ExpenseDate]
GO
ALTER TABLE [dbo].[Inventory] ADD  DEFAULT ((0)) FOR [Quantity]
GO
ALTER TABLE [dbo].[Inventory] ADD  DEFAULT ((0)) FOR [MinStockQuantity]
GO
ALTER TABLE [dbo].[Payment] ADD  DEFAULT (getdate()) FOR [PaymentDate]
GO
ALTER TABLE [dbo].[Product] ADD  DEFAULT ('Unit') FOR [UnitOfMeasure]
GO
ALTER TABLE [dbo].[Product] ADD  DEFAULT ((1)) FOR [IsSerialTracked]
GO
ALTER TABLE [dbo].[Product] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[ProductUnit] ADD  DEFAULT ((0)) FOR [IsPurchasedUnit]
GO
ALTER TABLE [dbo].[ProductUnit] ADD  DEFAULT ((0)) FOR [IsSoldUnit]
GO
ALTER TABLE [dbo].[Purchase] ADD  DEFAULT (getdate()) FOR [CreatedAt]
GO
ALTER TABLE [dbo].[Refrigerator] ADD  DEFAULT ((1)) FOR [IsInverter]
GO
ALTER TABLE [dbo].[Role] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Sale] ADD  DEFAULT (getdate()) FOR [SaleDate]
GO
ALTER TABLE [dbo].[Sale] ADD  DEFAULT ((0)) FOR [DiscountAmount]
GO
ALTER TABLE [dbo].[Sale] ADD  DEFAULT ((0)) FOR [TaxAmount]
GO
ALTER TABLE [dbo].[Sale] ADD  DEFAULT ('Draft') FOR [Status]
GO
ALTER TABLE [dbo].[ServiceOrder] ADD  DEFAULT ((0)) FOR [ServiceCharges]
GO
ALTER TABLE [dbo].[ServiceType] ADD  DEFAULT ((0)) FOR [DefaultCharges]
GO
ALTER TABLE [dbo].[ServiceType] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Supplier] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[Warehouse] ADD  DEFAULT ((1)) FOR [IsActive]
GO
ALTER TABLE [dbo].[WashingMachine] ADD  DEFAULT ((1)) FOR [IsInverter]
GO
ALTER TABLE [dbo].[AC]  WITH CHECK ADD  CONSTRAINT [FK_AC_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[AC] CHECK CONSTRAINT [FK_AC_Product]
GO
ALTER TABLE [dbo].[Employee]  WITH CHECK ADD  CONSTRAINT [FK_Employee_Role] FOREIGN KEY([RoleId])
REFERENCES [dbo].[Role] ([RoleId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Employee] CHECK CONSTRAINT [FK_Employee_Role]
GO
ALTER TABLE [dbo].[EmployeeAddress]  WITH CHECK ADD  CONSTRAINT [FK_EmployeeAddress_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[EmployeeAddress] CHECK CONSTRAINT [FK_EmployeeAddress_Employee]
GO
ALTER TABLE [dbo].[EmployeePhoneNumber]  WITH CHECK ADD  CONSTRAINT [FK_EmployeePhoneNumber_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[EmployeePhoneNumber] CHECK CONSTRAINT [FK_EmployeePhoneNumber_Employee]
GO
ALTER TABLE [dbo].[Expense]  WITH CHECK ADD  CONSTRAINT [FK_Expense_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Expense] CHECK CONSTRAINT [FK_Expense_Employee]
GO
ALTER TABLE [dbo].[Inventory]  WITH CHECK ADD  CONSTRAINT [FK_Inventory_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Inventory] CHECK CONSTRAINT [FK_Inventory_Product]
GO
ALTER TABLE [dbo].[Inventory]  WITH CHECK ADD  CONSTRAINT [FK_Inventory_Warehouse] FOREIGN KEY([WarehouseId])
REFERENCES [dbo].[Warehouse] ([WarehouseId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Inventory] CHECK CONSTRAINT [FK_Inventory_Warehouse]
GO
ALTER TABLE [dbo].[LoginEmployee]  WITH CHECK ADD  CONSTRAINT [FK_LoginEmployee_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[LoginEmployee] CHECK CONSTRAINT [FK_LoginEmployee_Employee]
GO
ALTER TABLE [dbo].[Microwave]  WITH CHECK ADD  CONSTRAINT [FK_Microwave_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[Microwave] CHECK CONSTRAINT [FK_Microwave_Product]
GO
ALTER TABLE [dbo].[Payment]  WITH CHECK ADD  CONSTRAINT [FK_Payment_Employee] FOREIGN KEY([EmployeeResponsibleId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Payment] CHECK CONSTRAINT [FK_Payment_Employee]
GO
ALTER TABLE [dbo].[Product]  WITH CHECK ADD  CONSTRAINT [FK_Product_Brand] FOREIGN KEY([BrandId])
REFERENCES [dbo].[Brand] ([BrandId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Product] CHECK CONSTRAINT [FK_Product_Brand]
GO
ALTER TABLE [dbo].[Product]  WITH CHECK ADD  CONSTRAINT [FK_Product_Category] FOREIGN KEY([CategoryId])
REFERENCES [dbo].[Category] ([CategoryId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Product] CHECK CONSTRAINT [FK_Product_Category]
GO
ALTER TABLE [dbo].[ProductUnit]  WITH CHECK ADD  CONSTRAINT [FK_ProductUnit_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[ProductUnit] CHECK CONSTRAINT [FK_ProductUnit_Product]
GO
ALTER TABLE [dbo].[Purchase]  WITH CHECK ADD  CONSTRAINT [FK_Purchase_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Purchase] CHECK CONSTRAINT [FK_Purchase_Employee]
GO
ALTER TABLE [dbo].[Purchase]  WITH CHECK ADD  CONSTRAINT [FK_Purchase_Supplier] FOREIGN KEY([SupplierId])
REFERENCES [dbo].[Supplier] ([SupplierId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Purchase] CHECK CONSTRAINT [FK_Purchase_Supplier]
GO
ALTER TABLE [dbo].[Purchase]  WITH CHECK ADD  CONSTRAINT [FK_Purchase_Warehouse] FOREIGN KEY([WarehouseId])
REFERENCES [dbo].[Warehouse] ([WarehouseId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Purchase] CHECK CONSTRAINT [FK_Purchase_Warehouse]
GO
ALTER TABLE [dbo].[PurchaseDetail]  WITH CHECK ADD  CONSTRAINT [FK_PurchaseDetail_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[PurchaseDetail] CHECK CONSTRAINT [FK_PurchaseDetail_Product]
GO
ALTER TABLE [dbo].[PurchaseDetail]  WITH CHECK ADD  CONSTRAINT [FK_PurchaseDetail_Purchase] FOREIGN KEY([PurchaseId])
REFERENCES [dbo].[Purchase] ([PurchaseId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[PurchaseDetail] CHECK CONSTRAINT [FK_PurchaseDetail_Purchase]
GO
ALTER TABLE [dbo].[PurchasedUnit]  WITH CHECK ADD  CONSTRAINT [FK_PurchasedUnit_ProductUnit] FOREIGN KEY([ProductUnitId])
REFERENCES [dbo].[ProductUnit] ([ProductUnitId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[PurchasedUnit] CHECK CONSTRAINT [FK_PurchasedUnit_ProductUnit]
GO
ALTER TABLE [dbo].[PurchasedUnit]  WITH CHECK ADD  CONSTRAINT [FK_PurchasedUnit_PurchaseDetail] FOREIGN KEY([PurchaseDetailId])
REFERENCES [dbo].[PurchaseDetail] ([PurchaseDetailId])
GO
ALTER TABLE [dbo].[PurchasedUnit] CHECK CONSTRAINT [FK_PurchasedUnit_PurchaseDetail]
GO
ALTER TABLE [dbo].[PurchasePayment]  WITH CHECK ADD  CONSTRAINT [FK_PurchasePayment_Payment] FOREIGN KEY([PaymentId])
REFERENCES [dbo].[Payment] ([PaymentId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[PurchasePayment] CHECK CONSTRAINT [FK_PurchasePayment_Payment]
GO
ALTER TABLE [dbo].[PurchasePayment]  WITH CHECK ADD  CONSTRAINT [FK_PurchasePayment_Purchase] FOREIGN KEY([PurchaseId])
REFERENCES [dbo].[Purchase] ([PurchaseId])
GO
ALTER TABLE [dbo].[PurchasePayment] CHECK CONSTRAINT [FK_PurchasePayment_Purchase]
GO
ALTER TABLE [dbo].[Refrigerator]  WITH CHECK ADD  CONSTRAINT [FK_Refrigerator_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[Refrigerator] CHECK CONSTRAINT [FK_Refrigerator_Product]
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD  CONSTRAINT [FK_Sale_Customer] FOREIGN KEY([CustomerId])
REFERENCES [dbo].[Customer] ([CustomerId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Sale] CHECK CONSTRAINT [FK_Sale_Customer]
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD  CONSTRAINT [FK_Sale_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Sale] CHECK CONSTRAINT [FK_Sale_Employee]
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD  CONSTRAINT [FK_Sale_Warehouse] FOREIGN KEY([WarehouseId])
REFERENCES [dbo].[Warehouse] ([WarehouseId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[Sale] CHECK CONSTRAINT [FK_Sale_Warehouse]
GO
ALTER TABLE [dbo].[SaleDetail]  WITH CHECK ADD  CONSTRAINT [FK_SaleDetail_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[SaleDetail] CHECK CONSTRAINT [FK_SaleDetail_Product]
GO
ALTER TABLE [dbo].[SaleDetail]  WITH CHECK ADD  CONSTRAINT [FK_SaleDetail_Sale] FOREIGN KEY([SaleId])
REFERENCES [dbo].[Sale] ([SaleId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[SaleDetail] CHECK CONSTRAINT [FK_SaleDetail_Sale]
GO
ALTER TABLE [dbo].[SalePayment]  WITH CHECK ADD  CONSTRAINT [FK_SalePayment_Payment] FOREIGN KEY([PaymentId])
REFERENCES [dbo].[Payment] ([PaymentId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[SalePayment] CHECK CONSTRAINT [FK_SalePayment_Payment]
GO
ALTER TABLE [dbo].[SalePayment]  WITH CHECK ADD  CONSTRAINT [FK_SalePayment_Sale] FOREIGN KEY([SaleId])
REFERENCES [dbo].[Sale] ([SaleId])
GO
ALTER TABLE [dbo].[SalePayment] CHECK CONSTRAINT [FK_SalePayment_Sale]
GO
ALTER TABLE [dbo].[ServiceAssignment]  WITH CHECK ADD  CONSTRAINT [FK_ServiceAssignment_Employee] FOREIGN KEY([EmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
GO
ALTER TABLE [dbo].[ServiceAssignment] CHECK CONSTRAINT [FK_ServiceAssignment_Employee]
GO
ALTER TABLE [dbo].[ServiceAssignment]  WITH CHECK ADD  CONSTRAINT [FK_ServiceAssignment_ServiceOrder] FOREIGN KEY([ServiceOrderId])
REFERENCES [dbo].[ServiceOrder] ([ServiceOrderId])
GO
ALTER TABLE [dbo].[ServiceAssignment] CHECK CONSTRAINT [FK_ServiceAssignment_ServiceOrder]
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD  CONSTRAINT [FK_ServiceOrder_Customer] FOREIGN KEY([CustomerId])
REFERENCES [dbo].[Customer] ([CustomerId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[ServiceOrder] CHECK CONSTRAINT [FK_ServiceOrder_Customer]
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD  CONSTRAINT [FK_ServiceOrder_Employee] FOREIGN KEY([CreatedByEmployeeId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[ServiceOrder] CHECK CONSTRAINT [FK_ServiceOrder_Employee]
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD  CONSTRAINT [FK_ServiceOrder_ProductUnit] FOREIGN KEY([ProductUnitId])
REFERENCES [dbo].[ProductUnit] ([ProductUnitId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[ServiceOrder] CHECK CONSTRAINT [FK_ServiceOrder_ProductUnit]
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD  CONSTRAINT [FK_ServiceOrder_ServiceType] FOREIGN KEY([ServiceTypeId])
REFERENCES [dbo].[ServiceType] ([ServiceTypeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[ServiceOrder] CHECK CONSTRAINT [FK_ServiceOrder_ServiceType]
GO
ALTER TABLE [dbo].[ServiceOrderPayment]  WITH CHECK ADD  CONSTRAINT [FK_ServiceOrderPayment_Payment] FOREIGN KEY([PaymentId])
REFERENCES [dbo].[Payment] ([PaymentId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[ServiceOrderPayment] CHECK CONSTRAINT [FK_ServiceOrderPayment_Payment]
GO
ALTER TABLE [dbo].[ServiceOrderPayment]  WITH CHECK ADD  CONSTRAINT [FK_ServiceOrderPayment_ServiceOrder] FOREIGN KEY([ServiceOrderId])
REFERENCES [dbo].[ServiceOrder] ([ServiceOrderId])
GO
ALTER TABLE [dbo].[ServiceOrderPayment] CHECK CONSTRAINT [FK_ServiceOrderPayment_ServiceOrder]
GO
ALTER TABLE [dbo].[SoldUnit]  WITH CHECK ADD  CONSTRAINT [FK_SoldUnit_ProductUnit] FOREIGN KEY([ProductUnitId])
REFERENCES [dbo].[ProductUnit] ([ProductUnitId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[SoldUnit] CHECK CONSTRAINT [FK_SoldUnit_ProductUnit]
GO
ALTER TABLE [dbo].[SoldUnit]  WITH CHECK ADD  CONSTRAINT [FK_SoldUnit_SaleDetail] FOREIGN KEY([SaleDetailId])
REFERENCES [dbo].[SaleDetail] ([SaleDetailId])
GO
ALTER TABLE [dbo].[SoldUnit] CHECK CONSTRAINT [FK_SoldUnit_SaleDetail]
GO
ALTER TABLE [dbo].[StockMovement]  WITH CHECK ADD  CONSTRAINT [FK_StockMovement_Employee] FOREIGN KEY([EmployeeResponsibleId])
REFERENCES [dbo].[Employee] ([EmployeeId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[StockMovement] CHECK CONSTRAINT [FK_StockMovement_Employee]
GO
ALTER TABLE [dbo].[StockMovement]  WITH CHECK ADD  CONSTRAINT [FK_StockMovement_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[StockMovement] CHECK CONSTRAINT [FK_StockMovement_Product]
GO
ALTER TABLE [dbo].[StockMovement]  WITH CHECK ADD  CONSTRAINT [FK_StockMovement_Warehouse] FOREIGN KEY([WarehouseId])
REFERENCES [dbo].[Warehouse] ([WarehouseId])
ON UPDATE CASCADE
GO
ALTER TABLE [dbo].[StockMovement] CHECK CONSTRAINT [FK_StockMovement_Warehouse]
GO
ALTER TABLE [dbo].[WashingMachine]  WITH CHECK ADD  CONSTRAINT [FK_WashingMachine_Product] FOREIGN KEY([ProductId])
REFERENCES [dbo].[Product] ([ProductId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[WashingMachine] CHECK CONSTRAINT [FK_WashingMachine_Product]
GO
ALTER TABLE [dbo].[WholeSaleCustomer]  WITH CHECK ADD  CONSTRAINT [FK_WholeSaleCustomer_Customer] FOREIGN KEY([CustomerId])
REFERENCES [dbo].[Customer] ([CustomerId])
ON UPDATE CASCADE
ON DELETE CASCADE
GO
ALTER TABLE [dbo].[WholeSaleCustomer] CHECK CONSTRAINT [FK_WholeSaleCustomer_Customer]
GO
ALTER TABLE [dbo].[AC]  WITH CHECK ADD CHECK  (([CoolingCapacity]>=(0.0)))
GO
ALTER TABLE [dbo].[Customer]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Customer_Type] CHECK  (([Type]='Retail' OR [Type]='Wholesale'))
GO
ALTER TABLE [dbo].[Customer] CHECK CONSTRAINT [DOMAIN_Customer_Type]
GO
ALTER TABLE [dbo].[Employee]  WITH CHECK ADD CHECK  (([Salary]>=(0)))
GO
ALTER TABLE [dbo].[Employee]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Type] CHECK  (([Type]='NonLogin' OR [Type]='Login'))
GO
ALTER TABLE [dbo].[Employee] CHECK CONSTRAINT [DOMAIN_Type]
GO
ALTER TABLE [dbo].[Expense]  WITH CHECK ADD CHECK  (([Amount]>=(0)))
GO
ALTER TABLE [dbo].[Expense]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Expense_ExpenseCategory] CHECK  (([ExpenseCategory]='Other' OR [ExpenseCategory]='Maintenance' OR [ExpenseCategory]='Salaries' OR [ExpenseCategory]='Transport' OR [ExpenseCategory]='Utilities' OR [ExpenseCategory]='Rent'))
GO
ALTER TABLE [dbo].[Expense] CHECK CONSTRAINT [DOMAIN_Expense_ExpenseCategory]
GO
ALTER TABLE [dbo].[Expense]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Expense_PaymentMethod] CHECK  (([PaymentMethod]='Other' OR [PaymentMethod]='BankTransfer' OR [PaymentMethod]='Card' OR [PaymentMethod]='Cash'))
GO
ALTER TABLE [dbo].[Expense] CHECK CONSTRAINT [DOMAIN_Expense_PaymentMethod]
GO
ALTER TABLE [dbo].[Inventory]  WITH CHECK ADD CHECK  (([MinStockQuantity]>=(0)))
GO
ALTER TABLE [dbo].[Inventory]  WITH CHECK ADD CHECK  (([Quantity]>=(0)))
GO
ALTER TABLE [dbo].[Microwave]  WITH CHECK ADD CHECK  (([PowerOutputWatts]>(0)))
GO
ALTER TABLE [dbo].[Microwave]  WITH CHECK ADD CHECK  (([VolumeCapacity]>(0)))
GO
ALTER TABLE [dbo].[Payment]  WITH CHECK ADD CHECK  (([Amount]>(0)))
GO
ALTER TABLE [dbo].[Payment]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Payment_PaymentDirection] CHECK  (([PaymentDirection]='Outgoing' OR [PaymentDirection]='Incoming'))
GO
ALTER TABLE [dbo].[Payment] CHECK CONSTRAINT [DOMAIN_Payment_PaymentDirection]
GO
ALTER TABLE [dbo].[Payment]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Payment_PaymentMethod] CHECK  (([PaymentMethod]='Other' OR [PaymentMethod]='BankTransfer' OR [PaymentMethod]='Card' OR [PaymentMethod]='Cash'))
GO
ALTER TABLE [dbo].[Payment] CHECK CONSTRAINT [DOMAIN_Payment_PaymentMethod]
GO
ALTER TABLE [dbo].[Payment]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Payment_Type] CHECK  (([Type]='Other' OR [Type]='ServiceOrderPayment' OR [Type]='PurchasePayment' OR [Type]='SalePayment'))
GO
ALTER TABLE [dbo].[Payment] CHECK CONSTRAINT [DOMAIN_Payment_Type]
GO
ALTER TABLE [dbo].[Product]  WITH CHECK ADD CHECK  (([RetailPrice]>=(0)))
GO
ALTER TABLE [dbo].[Product]  WITH CHECK ADD CHECK  (([WholeSalePrice]>=(0)))
GO
ALTER TABLE [dbo].[ProductUnit]  WITH CHECK ADD  CONSTRAINT [CK_ProductUnit_WarrantyDates] CHECK  (([WarrantyEndDate] IS NULL OR [WarrantyStartDate] IS NULL OR [WarrantyEndDate]>=[WarrantyStartDate]))
GO
ALTER TABLE [dbo].[ProductUnit] CHECK CONSTRAINT [CK_ProductUnit_WarrantyDates]
GO
ALTER TABLE [dbo].[ProductUnit]  WITH CHECK ADD  CONSTRAINT [DOMAIN_ProductUnit_UnitStatus] CHECK  (([UnitStatus]='Retired' OR [UnitStatus]='UnderRepair' OR [UnitStatus]='Returned' OR [UnitStatus]='Sold' OR [UnitStatus]='InStock'))
GO
ALTER TABLE [dbo].[ProductUnit] CHECK CONSTRAINT [DOMAIN_ProductUnit_UnitStatus]
GO
ALTER TABLE [dbo].[Purchase]  WITH CHECK ADD CHECK  (([TotalAmount]>=(0.0)))
GO
ALTER TABLE [dbo].[Purchase]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Purchase_Status] CHECK  (([Status]='Cancelled' OR [Status]='Paid' OR [Status]='Partially Paid' OR [Status]='Unpaid'))
GO
ALTER TABLE [dbo].[Purchase] CHECK CONSTRAINT [DOMAIN_Purchase_Status]
GO
ALTER TABLE [dbo].[PurchaseDetail]  WITH CHECK ADD CHECK  (([Quantity]>(0)))
GO
ALTER TABLE [dbo].[PurchaseDetail]  WITH CHECK ADD CHECK  (([Subtotal]>=(0)))
GO
ALTER TABLE [dbo].[PurchaseDetail]  WITH CHECK ADD CHECK  (([UnitCost]>=(0)))
GO
ALTER TABLE [dbo].[Refrigerator]  WITH CHECK ADD CHECK  (([StorageCapacity]>(0)))
GO
ALTER TABLE [dbo].[Role]  WITH CHECK ADD  CONSTRAINT [DOMAIN_RoleName] CHECK  (([RoleName]='Technician' OR [RoleName]='InventoryStaff' OR [RoleName]='Sales Staff' OR [RoleName]='Manager' OR [RoleName]='Administrator'))
GO
ALTER TABLE [dbo].[Role] CHECK CONSTRAINT [DOMAIN_RoleName]
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD CHECK  (([DiscountAmount]>=(0.0)))
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD CHECK  (([Subtotal]>=(0.0)))
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD CHECK  (([TaxAmount]>=(0.0)))
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD CHECK  (([TotalAmount]>=(0.0)))
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Sale_Status] CHECK  (([Status]='Cancelled' OR [Status]='Confirmed' OR [Status]='Draft'))
GO
ALTER TABLE [dbo].[Sale] CHECK CONSTRAINT [DOMAIN_Sale_Status]
GO
ALTER TABLE [dbo].[Sale]  WITH CHECK ADD  CONSTRAINT [DOMAIN_Sale_Type] CHECK  (([SaleType]='Wholesale' OR [SaleType]='Retail'))
GO
ALTER TABLE [dbo].[Sale] CHECK CONSTRAINT [DOMAIN_Sale_Type]
GO
ALTER TABLE [dbo].[SaleDetail]  WITH CHECK ADD CHECK  (([Quantity]>(0)))
GO
ALTER TABLE [dbo].[SaleDetail]  WITH CHECK ADD CHECK  (([Subtotal]>=(0)))
GO
ALTER TABLE [dbo].[SaleDetail]  WITH CHECK ADD CHECK  (([UnitPrice]>=(0)))
GO
ALTER TABLE [dbo].[ServiceAssignment]  WITH CHECK ADD  CONSTRAINT [CK_ServiceAssignment_AssignmentDates] CHECK  (([CompletionDate] IS NULL OR [CompletionDate]>=[AssignedDate]))
GO
ALTER TABLE [dbo].[ServiceAssignment] CHECK CONSTRAINT [CK_ServiceAssignment_AssignmentDates]
GO
ALTER TABLE [dbo].[ServiceAssignment]  WITH CHECK ADD  CONSTRAINT [DOMAIN_ServiceAssignment_AssignmentStatus] CHECK  (([AssignmentStatus]='Reassigned' OR [AssignmentStatus]='Completed' OR [AssignmentStatus]='InProgress' OR [AssignmentStatus]='Assigned'))
GO
ALTER TABLE [dbo].[ServiceAssignment] CHECK CONSTRAINT [DOMAIN_ServiceAssignment_AssignmentStatus]
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD CHECK  (([ServiceCharges]>=(0)))
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD  CONSTRAINT [CK_ServiceOrder_ScheduleDates] CHECK  (([ScheduleDate] IS NULL OR [ScheduleDate]>=[OrderDate]))
GO
ALTER TABLE [dbo].[ServiceOrder] CHECK CONSTRAINT [CK_ServiceOrder_ScheduleDates]
GO
ALTER TABLE [dbo].[ServiceOrder]  WITH CHECK ADD  CONSTRAINT [DOMAIN_ServiceOrder_Status] CHECK  (([Status]='Cancelled' OR [Status]='Completed' OR [Status]='InProgress' OR [Status]='Assigned' OR [Status]='Pending'))
GO
ALTER TABLE [dbo].[ServiceOrder] CHECK CONSTRAINT [DOMAIN_ServiceOrder_Status]
GO
ALTER TABLE [dbo].[ServiceType]  WITH CHECK ADD CHECK  (([DefaultCharges]>=(0)))
GO
ALTER TABLE [dbo].[ServiceType]  WITH CHECK ADD  CONSTRAINT [DOMAIN_ServiceType_ServiceName] CHECK  (([ServiceName]='Inspection' OR [ServiceName]='Maintenance' OR [ServiceName]='Repairing' OR [ServiceName]='Installation'))
GO
ALTER TABLE [dbo].[ServiceType] CHECK CONSTRAINT [DOMAIN_ServiceType_ServiceName]
GO
ALTER TABLE [dbo].[StockMovement]  WITH CHECK ADD CHECK  (([Quantity]>(0)))
GO
ALTER TABLE [dbo].[StockMovement]  WITH CHECK ADD  CONSTRAINT [DOMAIN_MovementType] CHECK  (([MovementType]='ReturnIn' OR [MovementType]='TransferOut' OR [MovementType]='TransferIn' OR [MovementType]='AdjustmentOut' OR [MovementType]='AdjustmentIn' OR [MovementType]='SaleOut' OR [MovementType]='PurchaseIn'))
GO
ALTER TABLE [dbo].[StockMovement] CHECK CONSTRAINT [DOMAIN_MovementType]
GO
ALTER TABLE [dbo].[WashingMachine]  WITH CHECK ADD CHECK  (([LoadCapacity]>(0.0)))
GO
USE [master]
GO
ALTER DATABASE [HVAC_Management] SET  READ_WRITE 
GO
