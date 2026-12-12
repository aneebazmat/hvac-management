/* =====================================================================
   02_stored_procedures.sql  (idempotent: safe to run more than once)
   Transactional T-SQL stored procedures for multi-table operations.
   No DROP TABLE / ALTER TABLE / TRUNCATE / DELETE / UPDATE without WHERE.
   ===================================================================== */
USE [HVAC_Management];
GO

/* M5: Atomic stock adjustment (AdjustmentIn / AdjustmentOut) with negative-stock guard and audit movement. */
CREATE OR ALTER PROCEDURE dbo.sp_AdjustStock
  @WarehouseId INT,
  @ProductId INT,
  @Direction NVARCHAR(10),
  @Quantity INT,
  @EmployeeResponsibleId INT,
  @CauseType NVARCHAR(30) = N'ManualAdjustment',
  @CauseId INT = NULL,
  @Remarks NVARCHAR(300) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF @Quantity IS NULL OR @Quantity <= 0
  BEGIN
    THROW 50001, N'Adjustment quantity must be greater than zero.', 1;
  END

  IF @Direction NOT IN (N'In', N'Out')
  BEGIN
    THROW 50001, N'Adjustment direction must be In or Out.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Warehouse WHERE WarehouseId = @WarehouseId AND IsActive = 1)
  BEGIN
    THROW 50002, N'Warehouse does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Product WHERE ProductId = @ProductId AND IsActive = 1)
  BEGIN
    THROW 50003, N'Product does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (
    SELECT 1
    FROM dbo.Employee
    WHERE EmployeeId = @EmployeeResponsibleId
      AND ISNULL(IsActive, 1) = 1
  )
  BEGIN
    THROW 50004, N'Responsible employee does not exist or is inactive.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @MovementType NVARCHAR(30) = CASE
    WHEN @Direction = N'In' THEN N'AdjustmentIn'
    ELSE N'AdjustmentOut'
  END;
  DECLARE @InventoryId INT = NULL;
  DECLARE @CurrentQty INT = 0;
  DECLARE @NewQty INT = 0;
  DECLARE @MovementId INT = 0;

  BEGIN TRY
    BEGIN TRANSACTION;

    SELECT
      @InventoryId = InventoryId,
      @CurrentQty = Quantity
    FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
    WHERE WarehouseId = @WarehouseId
      AND ProductId = @ProductId;

    IF @Direction = N'Out'
    BEGIN
      IF @InventoryId IS NULL OR @CurrentQty < @Quantity
      BEGIN
        THROW 50005, N'Insufficient stock in warehouse for this adjustment.', 1;
      END

      SET @NewQty = @CurrentQty - @Quantity;

      UPDATE dbo.Inventory
      SET Quantity = @NewQty,
          LastUpdatedAt = @Now
      WHERE InventoryId = @InventoryId;
    END
    ELSE
    BEGIN
      IF @InventoryId IS NULL
      BEGIN
        SET @NewQty = @Quantity;

        INSERT INTO dbo.Inventory (ProductId, WarehouseId, Quantity, MinStockQuantity, LastUpdatedAt)
        VALUES (@ProductId, @WarehouseId, @NewQty, 0, @Now);

        SET @InventoryId = CAST(SCOPE_IDENTITY() AS INT);
      END
      ELSE
      BEGIN
        SET @NewQty = @CurrentQty + @Quantity;

        UPDATE dbo.Inventory
        SET Quantity = @NewQty,
            LastUpdatedAt = @Now
        WHERE InventoryId = @InventoryId;
      END
    END

    INSERT INTO dbo.StockMovement (
      WarehouseId,
      ProductId,
      EmployeeResponsibleId,
      MovementType,
      Quantity,
      MovementDate,
      CauseType,
      CauseId,
      Remarks
    )
    VALUES (
      @WarehouseId,
      @ProductId,
      @EmployeeResponsibleId,
      @MovementType,
      @Quantity,
      @Now,
      @CauseType,
      @CauseId,
      @Remarks
    );

    SET @MovementId = CAST(SCOPE_IDENTITY() AS INT);

    COMMIT TRANSACTION;

    SELECT
      @InventoryId AS InventoryId,
      @MovementId AS MovementId,
      @WarehouseId AS WarehouseId,
      @ProductId AS ProductId,
      @MovementType AS MovementType,
      @Quantity AS AdjustedQuantity,
      @NewQty AS NewQuantity,
      @Now AS MovementDate;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO


/* M5: Atomic inter-warehouse stock transfer writing TransferOut and TransferIn movements together. */
CREATE OR ALTER PROCEDURE dbo.sp_TransferStock
  @FromWarehouseId INT,
  @ToWarehouseId INT,
  @ProductId INT,
  @Quantity INT,
  @EmployeeResponsibleId INT,
  @Remarks NVARCHAR(300) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF @Quantity IS NULL OR @Quantity <= 0
  BEGIN
    THROW 50001, N'Transfer quantity must be greater than zero.', 1;
  END

  IF @FromWarehouseId = @ToWarehouseId
  BEGIN
    THROW 50006, N'Source and destination warehouses must be different.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Warehouse WHERE WarehouseId = @FromWarehouseId AND IsActive = 1)
  BEGIN
    THROW 50002, N'Source warehouse does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Warehouse WHERE WarehouseId = @ToWarehouseId AND IsActive = 1)
  BEGIN
    THROW 50002, N'Destination warehouse does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Product WHERE ProductId = @ProductId AND IsActive = 1)
  BEGIN
    THROW 50003, N'Product does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (
    SELECT 1
    FROM dbo.Employee
    WHERE EmployeeId = @EmployeeResponsibleId
      AND ISNULL(IsActive, 1) = 1
  )
  BEGIN
    THROW 50004, N'Responsible employee does not exist or is inactive.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @SrcInventoryId INT = NULL;
  DECLARE @SrcQty INT = 0;
  DECLARE @SrcNewQty INT = 0;
  DECLARE @DstInventoryId INT = NULL;
  DECLARE @DstQty INT = 0;
  DECLARE @DstNewQty INT = 0;
  DECLARE @OutMovementId INT = 0;
  DECLARE @InMovementId INT = 0;

  BEGIN TRY
    BEGIN TRANSACTION;

    SELECT
      @SrcInventoryId = InventoryId,
      @SrcQty = Quantity
    FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
    WHERE WarehouseId = @FromWarehouseId
      AND ProductId = @ProductId;

    IF @SrcInventoryId IS NULL OR @SrcQty < @Quantity
    BEGIN
      THROW 50005, N'Insufficient stock in source warehouse for transfer.', 1;
    END

    SET @SrcNewQty = @SrcQty - @Quantity;

    UPDATE dbo.Inventory
    SET Quantity = @SrcNewQty,
        LastUpdatedAt = @Now
    WHERE InventoryId = @SrcInventoryId;

    SELECT
      @DstInventoryId = InventoryId,
      @DstQty = Quantity
    FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
    WHERE WarehouseId = @ToWarehouseId
      AND ProductId = @ProductId;

    IF @DstInventoryId IS NULL
    BEGIN
      SET @DstNewQty = @Quantity;

      INSERT INTO dbo.Inventory (ProductId, WarehouseId, Quantity, MinStockQuantity, LastUpdatedAt)
      VALUES (@ProductId, @ToWarehouseId, @DstNewQty, 0, @Now);

      SET @DstInventoryId = CAST(SCOPE_IDENTITY() AS INT);
    END
    ELSE
    BEGIN
      SET @DstNewQty = @DstQty + @Quantity;

      UPDATE dbo.Inventory
      SET Quantity = @DstNewQty,
          LastUpdatedAt = @Now
      WHERE InventoryId = @DstInventoryId;
    END

    INSERT INTO dbo.StockMovement (
      WarehouseId,
      ProductId,
      EmployeeResponsibleId,
      MovementType,
      Quantity,
      MovementDate,
      CauseType,
      CauseId,
      Remarks
    )
    VALUES (
      @FromWarehouseId,
      @ProductId,
      @EmployeeResponsibleId,
      N'TransferOut',
      @Quantity,
      @Now,
      N'StockTransfer',
      @ToWarehouseId,
      @Remarks
    );
    SET @OutMovementId = CAST(SCOPE_IDENTITY() AS INT);

    INSERT INTO dbo.StockMovement (
      WarehouseId,
      ProductId,
      EmployeeResponsibleId,
      MovementType,
      Quantity,
      MovementDate,
      CauseType,
      CauseId,
      Remarks
    )
    VALUES (
      @ToWarehouseId,
      @ProductId,
      @EmployeeResponsibleId,
      N'TransferIn',
      @Quantity,
      @Now,
      N'StockTransfer',
      @FromWarehouseId,
      @Remarks
    );
    SET @InMovementId = CAST(SCOPE_IDENTITY() AS INT);

    COMMIT TRANSACTION;

    SELECT
      @OutMovementId AS OutMovementId,
      @InMovementId AS InMovementId,
      @FromWarehouseId AS FromWarehouseId,
      @ToWarehouseId AS ToWarehouseId,
      @ProductId AS ProductId,
      @Quantity AS Quantity,
      @SrcNewQty AS FromNewQuantity,
      @DstNewQty AS ToNewQuantity,
      @Now AS MovementDate;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO

/* M6: Atomic purchase order creation + immediate stock receipt (Inventory, PurchaseIn, ProductUnit, PurchasedUnit). */
CREATE OR ALTER PROCEDURE dbo.sp_CreatePurchase
  @SupplierId INT,
  @WarehouseId INT,
  @EmployeeId INT,
  @PurchaseDate DATETIME2(7) = NULL,
  @SupplierInvoiceNumber NVARCHAR(80) = NULL,
  @Remarks NVARCHAR(300) = NULL,
  @LinesJson NVARCHAR(MAX)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF NOT EXISTS (SELECT 1 FROM dbo.Supplier WHERE SupplierId = @SupplierId AND ISNULL(IsActive, 1) = 1)
  BEGIN
    THROW 50002, N'Supplier does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Warehouse WHERE WarehouseId = @WarehouseId AND IsActive = 1)
  BEGIN
    THROW 50002, N'Warehouse does not exist or is inactive.', 1;
  END

  IF NOT EXISTS (SELECT 1 FROM dbo.Employee WHERE EmployeeId = @EmployeeId AND ISNULL(IsActive, 1) = 1)
  BEGIN
    THROW 50004, N'Employee does not exist or is inactive.', 1;
  END

  IF @LinesJson IS NULL OR ISJSON(@LinesJson) <> 1
  BEGIN
    THROW 50001, N'Purchase lines payload must be valid JSON.', 1;
  END

  DECLARE @Lines TABLE (
    RowNum INT IDENTITY(1, 1) PRIMARY KEY,
    ProductId INT NOT NULL,
    Quantity INT NOT NULL,
    UnitCost DECIMAL(12, 2) NOT NULL,
    SerialsJson NVARCHAR(MAX) NULL
  );

  INSERT INTO @Lines (ProductId, Quantity, UnitCost, SerialsJson)
  SELECT
    ProductId,
    Quantity,
    UnitCost,
    SerialsJson
  FROM OPENJSON(@LinesJson)
  WITH (
    ProductId INT '$.productId',
    Quantity INT '$.quantity',
    UnitCost DECIMAL(12, 2) '$.unitCost',
    SerialsJson NVARCHAR(MAX) '$.serialNumbers' AS JSON
  );

  IF NOT EXISTS (SELECT 1 FROM @Lines)
  BEGIN
    THROW 50001, N'Purchase must include at least one line item.', 1;
  END

  IF EXISTS (SELECT 1 FROM @Lines WHERE Quantity <= 0 OR UnitCost < 0)
  BEGIN
    THROW 50001, N'All purchase lines require positive quantity and non-negative unit cost.', 1;
  END

  IF EXISTS (
    SELECT 1
    FROM @Lines l
    LEFT JOIN dbo.Product p ON p.ProductId = l.ProductId
    WHERE p.ProductId IS NULL OR p.IsActive = 0
  )
  BEGIN
    THROW 50003, N'One or more selected products do not exist or are inactive.', 1;
  END

  DECLARE @AllSerials TABLE (
    SerialRowNum INT IDENTITY(1, 1) PRIMARY KEY,
    LineRowNum INT NOT NULL,
    SerialNumber NVARCHAR(30) NOT NULL
  );

  INSERT INTO @AllSerials (LineRowNum, SerialNumber)
  SELECT
    l.RowNum,
    LTRIM(RTRIM(CAST(s.[value] AS NVARCHAR(30))))
  FROM @Lines l
  CROSS APPLY OPENJSON(ISNULL(l.SerialsJson, N'[]')) s
  WHERE NULLIF(LTRIM(RTRIM(CAST(s.[value] AS NVARCHAR(30)))), N'') IS NOT NULL;

  IF EXISTS (
    SELECT 1
    FROM @Lines l
    INNER JOIN dbo.Product p ON p.ProductId = l.ProductId
    OUTER APPLY (
      SELECT COUNT(*) AS SerialCount
      FROM @AllSerials a
      WHERE a.LineRowNum = l.RowNum
    ) sc
    WHERE (p.IsSerialTracked = 1 AND ISNULL(sc.SerialCount, 0) <> l.Quantity)
       OR (p.IsSerialTracked = 0 AND ISNULL(sc.SerialCount, 0) > 0)
  )
  BEGIN
    THROW 50007, N'Serial number count must match quantity for serial-tracked products and be empty otherwise.', 1;
  END

  IF EXISTS (
    SELECT SerialNumber
    FROM @AllSerials
    GROUP BY SerialNumber
    HAVING COUNT(*) > 1
  )
  BEGIN
    THROW 50008, N'Duplicate serial numbers detected within purchase lines.', 1;
  END

  IF EXISTS (
    SELECT 1
    FROM @AllSerials a
    INNER JOIN dbo.ProductUnit pu ON pu.SerialNumber = a.SerialNumber
  )
  BEGIN
    THROW 50008, N'One or more serial numbers already exist in ProductUnit.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @EffectivePurchaseDate DATETIME2(7) = ISNULL(@PurchaseDate, @Now);
  DECLARE @TotalAmount DECIMAL(12, 2) = (
    SELECT CAST(SUM(CAST(Quantity AS DECIMAL(12, 2)) * UnitCost) AS DECIMAL(12, 2))
    FROM @Lines
  );
  DECLARE @PurchaseId INT = 0;

  BEGIN TRY
    BEGIN TRANSACTION;

    INSERT INTO dbo.Purchase (
      SupplierId,
      WarehouseId,
      EmployeeId,
      PurchaseDate,
      SupplierInvoiceNumber,
      TotalAmount,
      Status,
      Remarks,
      CreatedAt
    )
    VALUES (
      @SupplierId,
      @WarehouseId,
      @EmployeeId,
      @EffectivePurchaseDate,
      @SupplierInvoiceNumber,
      ISNULL(@TotalAmount, 0.00),
      N'Unpaid',
      @Remarks,
      @Now
    );

    SET @PurchaseId = CAST(SCOPE_IDENTITY() AS INT);

    DECLARE @MaxRow INT = (SELECT MAX(RowNum) FROM @Lines);
    DECLARE @Idx INT = 1;
    DECLARE @LineProductId INT;
    DECLARE @LineQty INT;
    DECLARE @LineCost DECIMAL(12, 2);
    DECLARE @LineSubtotal DECIMAL(12, 2);
    DECLARE @PurchaseDetailId INT;
    DECLARE @InvId INT;
    DECLARE @CurQty INT;
    DECLARE @SerialIdx INT;
    DECLARE @SerialEnd INT;
    DECLARE @SerialVal NVARCHAR(30);
    DECLARE @NewUnitId INT;

    WHILE @Idx <= @MaxRow
    BEGIN
      SELECT
        @LineProductId = ProductId,
        @LineQty = Quantity,
        @LineCost = UnitCost,
        @LineSubtotal = CAST(CAST(Quantity AS DECIMAL(12, 2)) * UnitCost AS DECIMAL(12, 2))
      FROM @Lines
      WHERE RowNum = @Idx;

      INSERT INTO dbo.PurchaseDetail (PurchaseId, ProductId, Quantity, UnitCost, Subtotal)
      VALUES (@PurchaseId, @LineProductId, @LineQty, @LineCost, @LineSubtotal);

      SET @PurchaseDetailId = CAST(SCOPE_IDENTITY() AS INT);

      SET @InvId = NULL;
      SET @CurQty = 0;

      SELECT
        @InvId = InventoryId,
        @CurQty = Quantity
      FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
      WHERE WarehouseId = @WarehouseId
        AND ProductId = @LineProductId;

      IF @InvId IS NULL
      BEGIN
        INSERT INTO dbo.Inventory (ProductId, WarehouseId, Quantity, MinStockQuantity, LastUpdatedAt)
        VALUES (@LineProductId, @WarehouseId, @LineQty, 0, @Now);
      END
      ELSE
      BEGIN
        UPDATE dbo.Inventory
        SET Quantity = @CurQty + @LineQty,
            LastUpdatedAt = @Now
        WHERE InventoryId = @InvId;
      END

      INSERT INTO dbo.StockMovement (
        WarehouseId,
        ProductId,
        EmployeeResponsibleId,
        MovementType,
        Quantity,
        MovementDate,
        CauseType,
        CauseId,
        Remarks
      )
      VALUES (
        @WarehouseId,
        @LineProductId,
        @EmployeeId,
        N'PurchaseIn',
        @LineQty,
        @Now,
        N'Purchase',
        @PurchaseId,
        @Remarks
      );

      SELECT
        @SerialIdx = MIN(SerialRowNum),
        @SerialEnd = MAX(SerialRowNum)
      FROM @AllSerials
      WHERE LineRowNum = @Idx;

      WHILE @SerialIdx IS NOT NULL AND @SerialIdx <= @SerialEnd
      BEGIN
        SELECT @SerialVal = SerialNumber
        FROM @AllSerials
        WHERE SerialRowNum = @SerialIdx AND LineRowNum = @Idx;

        IF @SerialVal IS NOT NULL
        BEGIN
          INSERT INTO dbo.ProductUnit (
            ProductId,
            SerialNumber,
            UnitStatus,
            WarrantyStartDate,
            WarrantyEndDate,
            IsPurchasedUnit,
            IsSoldUnit
          )
          VALUES (
            @LineProductId,
            @SerialVal,
            N'InStock',
            NULL,
            NULL,
            1,
            0
          );

          SET @NewUnitId = CAST(SCOPE_IDENTITY() AS INT);

          INSERT INTO dbo.PurchasedUnit (ProductUnitId, PurchaseDetailId)
          VALUES (@NewUnitId, @PurchaseDetailId);
        END

        SET @SerialIdx = @SerialIdx + 1;
      END

      SET @Idx = @Idx + 1;
    END

    COMMIT TRANSACTION;

    SELECT
      @PurchaseId AS PurchaseId,
      ISNULL(@TotalAmount, 0.00) AS TotalAmount,
      N'Unpaid' AS Status,
      @EffectivePurchaseDate AS PurchaseDate;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO

/* M6/M7/M8/M9 Shared: Atomic payment recorder preventing overpayment and recalculating Purchase status. */
CREATE OR ALTER PROCEDURE dbo.sp_RecordPayment
  @EntityType NVARCHAR(30),
  @EntityId INT = NULL,
  @Amount DECIMAL(12, 2),
  @PaymentMethod NVARCHAR(30),
  @PaymentDirection NVARCHAR(20) = NULL,
  @EmployeeResponsibleId INT,
  @PaymentDate DATETIME2(7) = NULL,
  @ReferenceNumber NVARCHAR(100) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF @Amount IS NULL OR @Amount <= 0
  BEGIN
    THROW 50001, N'Payment amount must be greater than zero.', 1;
  END

  IF @PaymentMethod NOT IN (N'Cash', N'BankTransfer', N'Card', N'Other')
  BEGIN
    THROW 50001, N'Invalid payment method.', 1;
  END

  IF @EntityType NOT IN (N'PurchasePayment', N'SalePayment', N'ServiceOrderPayment', N'Other')
  BEGIN
    THROW 50001, N'Invalid payment type.', 1;
  END

  IF NOT EXISTS (
    SELECT 1 FROM dbo.Employee WHERE EmployeeId = @EmployeeResponsibleId AND ISNULL(IsActive, 1) = 1
  )
  BEGIN
    THROW 50004, N'Responsible employee does not exist or is inactive.', 1;
  END

  DECLARE @EffectiveDate DATETIME2(7) = ISNULL(@PaymentDate, SYSUTCDATETIME());
  DECLARE @ResolvedDirection NVARCHAR(20) = @PaymentDirection;
  DECLARE @PaymentId INT = 0;
  DECLARE @TargetTotal DECIMAL(12, 2) = 0;
  DECLARE @ExistingPaid DECIMAL(12, 2) = 0;
  DECLARE @NewPaid DECIMAL(12, 2) = 0;
  DECLARE @NewStatus NVARCHAR(20) = NULL;
  DECLARE @DocStatus NVARCHAR(20) = NULL;

  BEGIN TRY
    BEGIN TRANSACTION;

    IF @EntityType = N'PurchasePayment'
    BEGIN
      IF @EntityId IS NULL
      BEGIN
        THROW 50001, N'PurchaseId is required for PurchasePayment.', 1;
      END

      SELECT
        @TargetTotal = TotalAmount,
        @DocStatus = Status
      FROM dbo.Purchase WITH (UPDLOCK, HOLDLOCK)
      WHERE PurchaseId = @EntityId;

      IF @DocStatus IS NULL
      BEGIN
        THROW 50010, N'Purchase not found.', 1;
      END

      IF @DocStatus = N'Cancelled'
      BEGIN
        THROW 50011, N'Cannot record payment for a cancelled purchase.', 1;
      END

      SELECT @ExistingPaid = ISNULL(SUM(p.Amount), 0.00)
      FROM dbo.PurchasePayment pp
      INNER JOIN dbo.Payment p ON p.PaymentId = pp.PaymentId
      WHERE pp.PurchaseId = @EntityId;

      IF (@ExistingPaid + @Amount) > @TargetTotal
      BEGIN
        THROW 50012, N'Payment amount exceeds remaining purchase balance due.', 1;
      END

      SET @ResolvedDirection = N'Outgoing';
      SET @NewPaid = @ExistingPaid + @Amount;
      SET @NewStatus = CASE
        WHEN @NewPaid >= @TargetTotal THEN N'Paid'
        WHEN @NewPaid > 0 THEN N'Partially Paid'
        ELSE N'Unpaid'
      END;

      INSERT INTO dbo.Payment (
        Amount,
        PaymentMethod,
        PaymentDirection,
        PaymentDate,
        EmployeeResponsibleId,
        ReferenceNumber,
        Type
      )
      VALUES (
        @Amount,
        @PaymentMethod,
        @ResolvedDirection,
        @EffectiveDate,
        @EmployeeResponsibleId,
        @ReferenceNumber,
        @EntityType
      );

      SET @PaymentId = CAST(SCOPE_IDENTITY() AS INT);

      INSERT INTO dbo.PurchasePayment (PaymentId, PurchaseId)
      VALUES (@PaymentId, @EntityId);

      UPDATE dbo.Purchase
      SET Status = @NewStatus
      WHERE PurchaseId = @EntityId;
    END
    ELSE IF @EntityType = N'SalePayment'
    BEGIN
      IF @EntityId IS NULL
      BEGIN
        THROW 50001, N'SaleId is required for SalePayment.', 1;
      END

      SELECT
        @TargetTotal = TotalAmount,
        @DocStatus = Status
      FROM dbo.Sale WITH (UPDLOCK, HOLDLOCK)
      WHERE SaleId = @EntityId;

      IF @DocStatus IS NULL
      BEGIN
        THROW 50010, N'Sale not found.', 1;
      END

      IF @DocStatus <> N'Confirmed'
      BEGIN
        THROW 50011, N'Payments can only be recorded against Confirmed sales.', 1;
      END

      SELECT @ExistingPaid = ISNULL(SUM(p.Amount), 0.00)
      FROM dbo.SalePayment sp
      INNER JOIN dbo.Payment p ON p.PaymentId = sp.PaymentId
      WHERE sp.SaleId = @EntityId;

      IF (@ExistingPaid + @Amount) > @TargetTotal
      BEGIN
        THROW 50012, N'Payment amount exceeds remaining sale balance due.', 1;
      END

      SET @ResolvedDirection = N'Incoming';
      SET @NewPaid = @ExistingPaid + @Amount;
      SET @NewStatus = CASE
        WHEN @NewPaid >= @TargetTotal THEN N'Paid'
        WHEN @NewPaid > 0 THEN N'Partially Paid'
        ELSE N'Unpaid'
      END;

      INSERT INTO dbo.Payment (
        Amount,
        PaymentMethod,
        PaymentDirection,
        PaymentDate,
        EmployeeResponsibleId,
        ReferenceNumber,
        Type
      )
      VALUES (
        @Amount,
        @PaymentMethod,
        @ResolvedDirection,
        @EffectiveDate,
        @EmployeeResponsibleId,
        @ReferenceNumber,
        @EntityType
      );

      SET @PaymentId = CAST(SCOPE_IDENTITY() AS INT);

      INSERT INTO dbo.SalePayment (PaymentId, SaleId)
      VALUES (@PaymentId, @EntityId);
    END
    ELSE IF @EntityType = N'ServiceOrderPayment'
    BEGIN
      IF @EntityId IS NULL
      BEGIN
        THROW 50001, N'ServiceOrderId is required for ServiceOrderPayment.', 1;
      END

      SELECT
        @TargetTotal = ServiceCharges,
        @DocStatus = Status
      FROM dbo.ServiceOrder WITH (UPDLOCK, HOLDLOCK)
      WHERE ServiceOrderId = @EntityId;

      IF @DocStatus IS NULL
      BEGIN
        THROW 50010, N'Service order not found.', 1;
      END

      IF @DocStatus = N'Cancelled'
      BEGIN
        THROW 50011, N'Cannot record payment for a cancelled service order.', 1;
      END

      SELECT @ExistingPaid = ISNULL(SUM(p.Amount), 0.00)
      FROM dbo.ServiceOrderPayment sop
      INNER JOIN dbo.Payment p ON p.PaymentId = sop.PaymentId
      WHERE sop.ServiceOrderId = @EntityId;

      IF (@ExistingPaid + @Amount) > @TargetTotal
      BEGIN
        THROW 50012, N'Payment amount exceeds remaining service charges due.', 1;
      END

      SET @ResolvedDirection = N'Incoming';
      SET @NewPaid = @ExistingPaid + @Amount;
      SET @NewStatus = CASE
        WHEN @NewPaid >= @TargetTotal THEN N'Paid'
        WHEN @NewPaid > 0 THEN N'Partially Paid'
        ELSE N'Unpaid'
      END;

      INSERT INTO dbo.Payment (
        Amount,
        PaymentMethod,
        PaymentDirection,
        PaymentDate,
        EmployeeResponsibleId,
        ReferenceNumber,
        Type
      )
      VALUES (
        @Amount,
        @PaymentMethod,
        @ResolvedDirection,
        @EffectiveDate,
        @EmployeeResponsibleId,
        @ReferenceNumber,
        @EntityType
      );

      SET @PaymentId = CAST(SCOPE_IDENTITY() AS INT);

      INSERT INTO dbo.ServiceOrderPayment (PaymentId, ServiceOrderId)
      VALUES (@PaymentId, @EntityId);
    END
    ELSE
    BEGIN
      IF @ResolvedDirection NOT IN (N'Incoming', N'Outgoing')
      BEGIN
        THROW 50001, N'PaymentDirection (Incoming or Outgoing) is required for Other payments.', 1;
      END

      INSERT INTO dbo.Payment (
        Amount,
        PaymentMethod,
        PaymentDirection,
        PaymentDate,
        EmployeeResponsibleId,
        ReferenceNumber,
        Type
      )
      VALUES (
        @Amount,
        @PaymentMethod,
        @ResolvedDirection,
        @EffectiveDate,
        @EmployeeResponsibleId,
        @ReferenceNumber,
        @EntityType
      );

      SET @PaymentId = CAST(SCOPE_IDENTITY() AS INT);
      SET @NewPaid = @Amount;
      SET @TargetTotal = @Amount;
      SET @NewStatus = N'Paid';
    END

    COMMIT TRANSACTION;

    SELECT
      @PaymentId AS PaymentId,
      @EntityType AS Type,
      @EntityId AS EntityId,
      @Amount AS Amount,
      @PaymentMethod AS PaymentMethod,
      @ResolvedDirection AS PaymentDirection,
      @NewPaid AS PaidAmount,
      (@TargetTotal - @NewPaid) AS DueAmount,
      @NewStatus AS ComputedStatus,
      @EffectiveDate AS PaymentDate;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO

/* M6: Atomic purchase cancellation (blocks if paid or units sold, reverses stock, retires units). */
CREATE OR ALTER PROCEDURE dbo.sp_CancelPurchase
  @PurchaseId INT,
  @EmployeeResponsibleId INT,
  @Reason NVARCHAR(300) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.Employee WHERE EmployeeId = @EmployeeResponsibleId AND ISNULL(IsActive, 1) = 1
  )
  BEGIN
    THROW 50004, N'Responsible employee does not exist or is inactive.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @WarehouseId INT = NULL;
  DECLARE @Status NVARCHAR(20) = NULL;
  DECLARE @RemarkText NVARCHAR(300) = ISNULL(NULLIF(LTRIM(RTRIM(@Reason)), N''), N'Purchase cancelled');

  BEGIN TRY
    BEGIN TRANSACTION;

    SELECT
      @WarehouseId = WarehouseId,
      @Status = Status
    FROM dbo.Purchase WITH (UPDLOCK, HOLDLOCK)
    WHERE PurchaseId = @PurchaseId;

    IF @Status IS NULL
    BEGIN
      THROW 50010, N'Purchase not found.', 1;
    END

    IF @Status = N'Cancelled'
    BEGIN
      THROW 50011, N'Purchase is already cancelled.', 1;
    END

    IF EXISTS (SELECT 1 FROM dbo.PurchasePayment WHERE PurchaseId = @PurchaseId)
    BEGIN
      THROW 50013, N'Cannot cancel purchase that already has recorded payments.', 1;
    END

    IF EXISTS (
      SELECT 1
      FROM dbo.PurchasedUnit pu
      INNER JOIN dbo.PurchaseDetail pd ON pd.PurchaseDetailId = pu.PurchaseDetailId
      INNER JOIN dbo.ProductUnit pru ON pru.ProductUnitId = pu.ProductUnitId
      WHERE pd.PurchaseId = @PurchaseId
        AND (pru.IsSoldUnit = 1 OR pru.UnitStatus <> N'InStock')
    )
    BEGIN
      THROW 50014, N'Cannot cancel purchase because one or more serial units are sold or no longer InStock.', 1;
    END

    DECLARE @Details TABLE (
      RowNum INT IDENTITY(1, 1) PRIMARY KEY,
      ProductId INT NOT NULL,
      Quantity INT NOT NULL
    );

    INSERT INTO @Details (ProductId, Quantity)
    SELECT ProductId, Quantity
    FROM dbo.PurchaseDetail
    WHERE PurchaseId = @PurchaseId;

    DECLARE @MaxRow INT = (SELECT MAX(RowNum) FROM @Details);
    DECLARE @Idx INT = 1;
    DECLARE @ProdId INT;
    DECLARE @Qty INT;
    DECLARE @InvId INT;
    DECLARE @CurQty INT;

    WHILE @Idx <= ISNULL(@MaxRow, 0)
    BEGIN
      SELECT @ProdId = ProductId, @Qty = Quantity
      FROM @Details
      WHERE RowNum = @Idx;

      SET @InvId = NULL;
      SET @CurQty = 0;

      SELECT
        @InvId = InventoryId,
        @CurQty = Quantity
      FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
      WHERE WarehouseId = @WarehouseId
        AND ProductId = @ProdId;

      IF @InvId IS NULL OR @CurQty < @Qty
      BEGIN
        THROW 50005, N'Insufficient stock in warehouse to reverse purchase receipt.', 1;
      END

      UPDATE dbo.Inventory
      SET Quantity = @CurQty - @Qty,
          LastUpdatedAt = @Now
      WHERE InventoryId = @InvId;

      INSERT INTO dbo.StockMovement (
        WarehouseId,
        ProductId,
        EmployeeResponsibleId,
        MovementType,
        Quantity,
        MovementDate,
        CauseType,
        CauseId,
        Remarks
      )
      VALUES (
        @WarehouseId,
        @ProdId,
        @EmployeeResponsibleId,
        N'AdjustmentOut',
        @Qty,
        @Now,
        N'PurchaseCancel',
        @PurchaseId,
        @RemarkText
      );

      SET @Idx = @Idx + 1;
    END

    UPDATE pru
    SET pru.UnitStatus = N'Retired'
    FROM dbo.ProductUnit pru
    INNER JOIN dbo.PurchasedUnit pu ON pu.ProductUnitId = pru.ProductUnitId
    INNER JOIN dbo.PurchaseDetail pd ON pd.PurchaseDetailId = pu.PurchaseDetailId
    WHERE pd.PurchaseId = @PurchaseId;

    UPDATE dbo.Purchase
    SET Status = N'Cancelled'
    WHERE PurchaseId = @PurchaseId;

    COMMIT TRANSACTION;

    SELECT
      @PurchaseId AS PurchaseId,
      N'Cancelled' AS Status,
      @Now AS CancelledAt;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO

/* M7: Atomic sale confirmation: verify Draft, deduct warehouse stock, log SaleOut movements, assign SoldUnits. */
CREATE OR ALTER PROCEDURE dbo.sp_ConfirmSale
  @SaleId INT,
  @EmployeeResponsibleId INT,
  @SerialSelectionsJson NVARCHAR(MAX) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.Employee WHERE EmployeeId = @EmployeeResponsibleId AND ISNULL(IsActive, 1) = 1
  )
  BEGIN
    THROW 50004, N'Responsible employee does not exist or is inactive.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @WarehouseId INT = NULL;
  DECLARE @CustomerId INT = NULL;
  DECLARE @SaleStatus NVARCHAR(20) = NULL;
  DECLARE @SaleType NVARCHAR(80) = NULL;

  DECLARE @Selections TABLE (
    SelectionRow INT IDENTITY(1, 1) PRIMARY KEY,
    SaleDetailId INT NOT NULL,
    ProductUnitId INT NOT NULL,
    WarrantyStartDate DATETIME2(7) NULL,
    WarrantyEndDate DATETIME2(7) NULL
  );

  IF @SerialSelectionsJson IS NOT NULL AND LTRIM(RTRIM(@SerialSelectionsJson)) <> N''
  BEGIN
    IF ISJSON(@SerialSelectionsJson) <> 1
    BEGIN
      THROW 50001, N'Serial selections payload must be valid JSON.', 1;
    END

    INSERT INTO @Selections (SaleDetailId, ProductUnitId, WarrantyStartDate, WarrantyEndDate)
    SELECT
      SaleDetailId,
      ProductUnitId,
      TRY_CAST(NULLIF(WarrantyStartDate, N'') AS DATETIME2(7)),
      TRY_CAST(NULLIF(WarrantyEndDate, N'') AS DATETIME2(7))
    FROM OPENJSON(@SerialSelectionsJson)
    WITH (
      SaleDetailId INT '$.saleDetailId',
      ProductUnitId INT '$.productUnitId',
      WarrantyStartDate NVARCHAR(50) '$.warrantyStartDate',
      WarrantyEndDate NVARCHAR(50) '$.warrantyEndDate'
    );
  END

  IF EXISTS (
    SELECT 1
    FROM @Selections
    WHERE WarrantyStartDate IS NOT NULL
      AND WarrantyEndDate IS NOT NULL
      AND WarrantyEndDate < WarrantyStartDate
  )
  BEGIN
    THROW 50001, N'Warranty end date must be on or after warranty start date.', 1;
  END

  IF EXISTS (
    SELECT ProductUnitId
    FROM @Selections
    GROUP BY ProductUnitId
    HAVING COUNT(*) > 1
  )
  BEGIN
    THROW 50008, N'Duplicate ProductUnitId selected across sale lines.', 1;
  END

  BEGIN TRY
    BEGIN TRANSACTION;

    SELECT
      @WarehouseId = s.WarehouseId,
      @CustomerId = s.CustomerId,
      @SaleStatus = s.Status,
      @SaleType = s.SaleType
    FROM dbo.Sale s WITH (UPDLOCK, HOLDLOCK)
    WHERE s.SaleId = @SaleId;

    IF @SaleStatus IS NULL
    BEGIN
      THROW 50010, N'Sale not found.', 1;
    END

    IF @SaleStatus <> N'Draft'
    BEGIN
      THROW 50011, N'Only Draft sales can be confirmed.', 1;
    END

    IF NOT EXISTS (SELECT 1 FROM dbo.Warehouse WHERE WarehouseId = @WarehouseId AND IsActive = 1)
    BEGIN
      THROW 50002, N'Warehouse does not exist or is inactive.', 1;
    END

    IF NOT EXISTS (SELECT 1 FROM dbo.Customer WHERE CustomerId = @CustomerId AND ISNULL(IsActive, 1) = 1)
    BEGIN
      THROW 50002, N'Customer does not exist or is inactive.', 1;
    END

    IF @SaleType = N'Wholesale'
       AND NOT EXISTS (SELECT 1 FROM dbo.Customer WHERE CustomerId = @CustomerId AND Type = N'Wholesale')
    BEGIN
      THROW 50016, N'Wholesale sales require a Wholesale customer.', 1;
    END

    DECLARE @Details TABLE (
      RowNum INT IDENTITY(1, 1) PRIMARY KEY,
      SaleDetailId INT NOT NULL,
      ProductId INT NOT NULL,
      Quantity INT NOT NULL,
      IsSerialTracked BIT NOT NULL
    );

    INSERT INTO @Details (SaleDetailId, ProductId, Quantity, IsSerialTracked)
    SELECT
      sd.SaleDetailId,
      sd.ProductId,
      sd.Quantity,
      p.IsSerialTracked
    FROM dbo.SaleDetail sd
    INNER JOIN dbo.Product p ON p.ProductId = sd.ProductId
    WHERE sd.SaleId = @SaleId;

    IF NOT EXISTS (SELECT 1 FROM @Details)
    BEGIN
      THROW 50001, N'Sale must have at least one line item before confirmation.', 1;
    END

    IF EXISTS (
      SELECT 1
      FROM @Details d
      INNER JOIN dbo.Product p ON p.ProductId = d.ProductId
      WHERE p.IsActive = 0
    )
    BEGIN
      THROW 50003, N'One or more products on this sale are inactive.', 1;
    END

    IF EXISTS (
      SELECT 1
      FROM @Selections sel
      LEFT JOIN @Details d ON d.SaleDetailId = sel.SaleDetailId
      WHERE d.SaleDetailId IS NULL
    )
    BEGIN
      THROW 50007, N'Serial selection references a SaleDetail that does not belong to this sale.', 1;
    END

    IF EXISTS (
      SELECT 1
      FROM @Details d
      OUTER APPLY (
        SELECT COUNT(*) AS ChosenCount
        FROM @Selections sel
        WHERE sel.SaleDetailId = d.SaleDetailId
      ) c
      WHERE (d.IsSerialTracked = 1 AND ISNULL(c.ChosenCount, 0) <> d.Quantity)
         OR (d.IsSerialTracked = 0 AND ISNULL(c.ChosenCount, 0) > 0)
    )
    BEGIN
      THROW 50007, N'Selected serial unit count must match line quantity for serial-tracked items and be empty otherwise.', 1;
    END

    IF EXISTS (
      SELECT 1
      FROM @Selections sel
      INNER JOIN @Details d ON d.SaleDetailId = sel.SaleDetailId
      LEFT JOIN dbo.ProductUnit pu WITH (UPDLOCK, HOLDLOCK) ON pu.ProductUnitId = sel.ProductUnitId
      WHERE pu.ProductUnitId IS NULL
         OR pu.ProductId <> d.ProductId
         OR pu.UnitStatus <> N'InStock'
         OR pu.IsSoldUnit = 1
         OR EXISTS (SELECT 1 FROM dbo.SoldUnit su WHERE su.ProductUnitId = sel.ProductUnitId)
    )
    BEGIN
      THROW 50015, N'One or more selected serial units do not match the product or are no longer InStock.', 1;
    END

    DECLARE @MaxRow INT = (SELECT MAX(RowNum) FROM @Details);
    DECLARE @Idx INT = 1;
    DECLARE @ProdId INT;
    DECLARE @Qty INT;
    DECLARE @InvId INT;
    DECLARE @CurQty INT;

    WHILE @Idx <= @MaxRow
    BEGIN
      SELECT @ProdId = ProductId, @Qty = Quantity
      FROM @Details
      WHERE RowNum = @Idx;

      SET @InvId = NULL;
      SET @CurQty = 0;

      SELECT
        @InvId = InventoryId,
        @CurQty = Quantity
      FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
      WHERE WarehouseId = @WarehouseId
        AND ProductId = @ProdId;

      IF @InvId IS NULL OR @CurQty < @Qty
      BEGIN
        THROW 50005, N'Insufficient stock in warehouse to confirm sale.', 1;
      END

      UPDATE dbo.Inventory
      SET Quantity = @CurQty - @Qty,
          LastUpdatedAt = @Now
      WHERE InventoryId = @InvId;

      INSERT INTO dbo.StockMovement (
        WarehouseId,
        ProductId,
        EmployeeResponsibleId,
        MovementType,
        Quantity,
        MovementDate,
        CauseType,
        CauseId,
        Remarks
      )
      VALUES (
        @WarehouseId,
        @ProdId,
        @EmployeeResponsibleId,
        N'SaleOut',
        @Qty,
        @Now,
        N'Sale',
        @SaleId,
        N'Sale confirmed'
      );

      SET @Idx = @Idx + 1;
    END

    INSERT INTO dbo.SoldUnit (ProductUnitId, SaleDetailId)
    SELECT sel.ProductUnitId, sel.SaleDetailId
    FROM @Selections sel;

    UPDATE pu
    SET pu.UnitStatus = N'Sold',
        pu.IsSoldUnit = 1,
        pu.WarrantyStartDate = COALESCE(sel.WarrantyStartDate, pu.WarrantyStartDate),
        pu.WarrantyEndDate = COALESCE(sel.WarrantyEndDate, pu.WarrantyEndDate)
    FROM dbo.ProductUnit pu
    INNER JOIN @Selections sel ON sel.ProductUnitId = pu.ProductUnitId
    WHERE pu.ProductUnitId = sel.ProductUnitId;

    UPDATE dbo.Sale
    SET Status = N'Confirmed'
    WHERE SaleId = @SaleId;

    COMMIT TRANSACTION;

    SELECT
      @SaleId AS SaleId,
      N'Confirmed' AS Status,
      @Now AS ConfirmedAt;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO

/* M7: Atomic sale cancellation: Draft->Cancelled; Confirmed (if zero payments)->ReturnIn + restore units. */
CREATE OR ALTER PROCEDURE dbo.sp_CancelSale
  @SaleId INT,
  @EmployeeResponsibleId INT,
  @Reason NVARCHAR(300) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.Employee WHERE EmployeeId = @EmployeeResponsibleId AND ISNULL(IsActive, 1) = 1
  )
  BEGIN
    THROW 50004, N'Responsible employee does not exist or is inactive.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @WarehouseId INT = NULL;
  DECLARE @Status NVARCHAR(20) = NULL;
  DECLARE @RemarkText NVARCHAR(300) = ISNULL(NULLIF(LTRIM(RTRIM(@Reason)), N''), N'Sale cancelled');

  BEGIN TRY
    BEGIN TRANSACTION;

    SELECT
      @WarehouseId = WarehouseId,
      @Status = Status
    FROM dbo.Sale WITH (UPDLOCK, HOLDLOCK)
    WHERE SaleId = @SaleId;

    IF @Status IS NULL
    BEGIN
      THROW 50010, N'Sale not found.', 1;
    END

    IF @Status = N'Cancelled'
    BEGIN
      THROW 50011, N'Sale is already cancelled.', 1;
    END

    IF @Status = N'Confirmed'
    BEGIN
      IF EXISTS (SELECT 1 FROM dbo.SalePayment WHERE SaleId = @SaleId)
      BEGIN
        THROW 50013, N'Cannot cancel a confirmed sale that already has recorded payments.', 1;
      END

      DECLARE @Details TABLE (
        RowNum INT IDENTITY(1, 1) PRIMARY KEY,
        ProductId INT NOT NULL,
        Quantity INT NOT NULL
      );

      INSERT INTO @Details (ProductId, Quantity)
      SELECT ProductId, Quantity
      FROM dbo.SaleDetail
      WHERE SaleId = @SaleId;

      DECLARE @MaxRow INT = (SELECT MAX(RowNum) FROM @Details);
      DECLARE @Idx INT = 1;
      DECLARE @ProdId INT;
      DECLARE @Qty INT;
      DECLARE @InvId INT;
      DECLARE @CurQty INT;

      WHILE @Idx <= ISNULL(@MaxRow, 0)
      BEGIN
        SELECT @ProdId = ProductId, @Qty = Quantity
        FROM @Details
        WHERE RowNum = @Idx;

        SET @InvId = NULL;
        SET @CurQty = 0;

        SELECT
          @InvId = InventoryId,
          @CurQty = Quantity
        FROM dbo.Inventory WITH (UPDLOCK, HOLDLOCK)
        WHERE WarehouseId = @WarehouseId
          AND ProductId = @ProdId;

        IF @InvId IS NULL
        BEGIN
          INSERT INTO dbo.Inventory (ProductId, WarehouseId, Quantity, MinStockQuantity, LastUpdatedAt)
          VALUES (@ProdId, @WarehouseId, @Qty, 0, @Now);
        END
        ELSE
        BEGIN
          UPDATE dbo.Inventory
          SET Quantity = @CurQty + @Qty,
              LastUpdatedAt = @Now
          WHERE InventoryId = @InvId;
        END

        INSERT INTO dbo.StockMovement (
          WarehouseId,
          ProductId,
          EmployeeResponsibleId,
          MovementType,
          Quantity,
          MovementDate,
          CauseType,
          CauseId,
          Remarks
        )
        VALUES (
          @WarehouseId,
          @ProdId,
          @EmployeeResponsibleId,
          N'ReturnIn',
          @Qty,
          @Now,
          N'SaleCancel',
          @SaleId,
          @RemarkText
        );

        SET @Idx = @Idx + 1;
      END

      UPDATE pu
      SET pu.UnitStatus = N'InStock',
          pu.IsSoldUnit = 0
      FROM dbo.ProductUnit pu
      INNER JOIN dbo.SoldUnit su ON su.ProductUnitId = pu.ProductUnitId
      INNER JOIN dbo.SaleDetail sd ON sd.SaleDetailId = su.SaleDetailId
      WHERE sd.SaleId = @SaleId;

      DELETE su
      FROM dbo.SoldUnit su
      INNER JOIN dbo.SaleDetail sd ON sd.SaleDetailId = su.SaleDetailId
      WHERE sd.SaleId = @SaleId;
    END

    UPDATE dbo.Sale
    SET Status = N'Cancelled'
    WHERE SaleId = @SaleId;

    COMMIT TRANSACTION;

    SELECT
      @SaleId AS SaleId,
      N'Cancelled' AS Status,
      @Now AS CancelledAt;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO

/* M8: Atomic technician team assignment (1..n Technician employees) transitioning Pending order -> Assigned. */
CREATE OR ALTER PROCEDURE dbo.sp_AssignTechnician
  @ServiceOrderId INT,
  @TechnicianIdsJson NVARCHAR(MAX),
  @Remarks NVARCHAR(500) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;

  IF @TechnicianIdsJson IS NULL OR ISJSON(@TechnicianIdsJson) <> 1
  BEGIN
    THROW 50001, N'TechnicianIdsJson must be a valid JSON array of employee IDs.', 1;
  END

  DECLARE @Techs TABLE (
    RowNum INT IDENTITY(1, 1) PRIMARY KEY,
    EmployeeId INT NOT NULL
  );

  INSERT INTO @Techs (EmployeeId)
  SELECT DISTINCT TRY_CAST([value] AS INT)
  FROM OPENJSON(@TechnicianIdsJson)
  WHERE TRY_CAST([value] AS INT) IS NOT NULL AND TRY_CAST([value] AS INT) > 0;

  IF NOT EXISTS (SELECT 1 FROM @Techs)
  BEGIN
    THROW 50001, N'Select at least one technician to assign.', 1;
  END

  IF EXISTS (
    SELECT 1
    FROM @Techs t
    LEFT JOIN dbo.Employee e ON e.EmployeeId = t.EmployeeId
    LEFT JOIN dbo.Role r ON r.RoleId = e.RoleId
    WHERE e.EmployeeId IS NULL
       OR ISNULL(e.IsActive, 1) = 0
       OR r.RoleName <> N'Technician'
  )
  BEGIN
    THROW 50020, N'All assigned employees must be active users with the Technician role.', 1;
  END

  DECLARE @Now DATETIME2(7) = SYSUTCDATETIME();
  DECLARE @OrderStatus NVARCHAR(20) = NULL;
  DECLARE @InsertedCount INT = 0;

  BEGIN TRY
    BEGIN TRANSACTION;

    SELECT @OrderStatus = Status
    FROM dbo.ServiceOrder WITH (UPDLOCK, HOLDLOCK)
    WHERE ServiceOrderId = @ServiceOrderId;

    IF @OrderStatus IS NULL
    BEGIN
      THROW 50010, N'Service order not found.', 1;
    END

    IF @OrderStatus IN (N'Completed', N'Cancelled')
    BEGIN
      THROW 50021, N'Cannot assign technicians to a Completed or Cancelled service order.', 1;
    END

    INSERT INTO dbo.ServiceAssignment (
      ServiceOrderId,
      EmployeeId,
      AssignedDate,
      CompletionDate,
      AssignmentStatus,
      Remarks
    )
    SELECT
      @ServiceOrderId,
      t.EmployeeId,
      @Now,
      NULL,
      N'Assigned',
      @Remarks
    FROM @Techs t
    WHERE NOT EXISTS (
      SELECT 1
      FROM dbo.ServiceAssignment sa
      WHERE sa.ServiceOrderId = @ServiceOrderId
        AND sa.EmployeeId = t.EmployeeId
        AND sa.AssignmentStatus IN (N'Assigned', N'InProgress')
    );

    SET @InsertedCount = @@ROWCOUNT;

    IF @InsertedCount = 0
    BEGIN
      THROW 50022, N'Selected technician(s) are already actively assigned to this service order.', 1;
    END

    IF @OrderStatus = N'Pending'
    BEGIN
      UPDATE dbo.ServiceOrder
      SET Status = N'Assigned'
      WHERE ServiceOrderId = @ServiceOrderId;
    END

    COMMIT TRANSACTION;

    SELECT
      @ServiceOrderId AS ServiceOrderId,
      @InsertedCount AS AssignedCount,
      CASE WHEN @OrderStatus = N'Pending' THEN N'Assigned' ELSE @OrderStatus END AS OrderStatus,
      @Now AS AssignedDate;
  END TRY
  BEGIN CATCH
    IF @@TRANCOUNT > 0
      ROLLBACK TRANSACTION;
    THROW;
  END CATCH
END
GO
