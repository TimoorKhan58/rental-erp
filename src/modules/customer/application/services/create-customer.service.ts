import { resolveDocumentCode } from "@/modules/settings/application/services/resolve-document-code";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import type { Customer } from "@/modules/customer/domain/customer.entity";
import type { CustomerDto } from "../dtos/customer.dto";
import {
  toCreateCustomerData,
  toCustomerDto,
  toCustomerId,
} from "../mappers/customer.mapper";
import {
  CreateCustomerSchema,
  type CreateCustomerInput,
} from "../schemas/customer.schemas";
import { toCustomerAuditValues } from "./customer-audit.mapper";
import {
  CUSTOMER_ENTITY_NAME,
  CUSTOMER_MODULE,
} from "./customer-service.constants";
import type { ICustomerTransactionRunner } from "./customer-transaction.runner";
import { parseRequest } from "@/shared/application/validation";
import { ConflictError } from "@/shared/infrastructure/errors";

const text = (value: string | null | undefined) => value?.trim() ?? "";

/** Whether the saved customer is what the form sends now. */
function sameContent(saved: Customer, sent: CreateCustomerInput): boolean {
  return (
    (sent.customerCode === undefined || text(sent.customerCode) === saved.customerCode) &&
    text(sent.name) === saved.name &&
    text(sent.phone) === saved.phone &&
    text(sent.cnic) === text(saved.cnic) &&
    text(sent.address) === saved.address &&
    text(sent.notes) === text(saved.notes) &&
    (sent.isActive ?? true) === saved.isActive
  );
}

export class CreateCustomerService {
  constructor(
    private readonly transactionRunner: ICustomerTransactionRunner,
    private readonly numberSequences: INumberSequenceRepository,
  ) {}

  async execute(input: CreateCustomerInput): Promise<CustomerDto> {
    const data = parseRequest(CreateCustomerSchema, input);

    const saved = await this.findEarlierSave(data);
    if (saved !== null) {
      return saved;
    }

    try {
      return await this.create(data);
    } catch (error) {
      // The same save may have finished while this one was running: the id is
      // the primary key, so only one of them can be stored.
      const savedMeanwhile = await this.findEarlierSave(data);
      if (savedMeanwhile !== null) {
        return savedMeanwhile;
      }
      throw error;
    }
  }

  /**
   * The customer an earlier try of this save already stored, or null. If it
   * differs from what is sent now, it is refused rather than answered as if
   * the new details were saved.
   */
  private async findEarlierSave(data: CreateCustomerInput): Promise<CustomerDto | null> {
    const { id } = data;
    if (id === undefined) {
      return null;
    }

    return this.transactionRunner.run(async ({ repository }) => {
      const saved = await repository.findById(toCustomerId(id));
      if (saved === null) {
        return null;
      }

      if (!sameContent(saved, data)) {
        throw new ConflictError({
          message: `This customer was already saved as ${saved.customerCode}. Your latest changes are not in it.`,
          details: { savedId: saved.id, customerCode: saved.customerCode },
        });
      }

      return toCustomerDto(saved);
    });
  }

  private async create(data: CreateCustomerInput): Promise<CustomerDto> {
    const customerCode = await resolveDocumentCode(
      this.numberSequences,
      "CUSTOMER",
      data.customerCode,
    );
    const createData = toCreateCustomerData({ ...data, customerCode });

    return this.transactionRunner.run(async ({ repository, auditLogger }) => {
      const existingCode = await repository.findByCustomerCode(
        createData.customerCode,
      );

      if (existingCode !== null) {
        throw new ConflictError({
          message: "Customer code already exists",
          details: { customerCode: createData.customerCode },
        });
      }

      const existingPhone = await repository.findByPhone(createData.phone);

      if (existingPhone !== null) {
        throw new ConflictError({
          message: `Phone number already exists. It belongs to ${existingPhone.name} (${existingPhone.customerCode}).`,
          details: { phone: createData.phone },
        });
      }

      const customer = await repository.create(createData);

      await auditLogger.log({
        module: CUSTOMER_MODULE,
        entityName: CUSTOMER_ENTITY_NAME,
        recordId: customer.id,
        action: "CREATE",
        status: "SUCCESS",
        newValues: toCustomerAuditValues(customer),
      });

      return toCustomerDto(customer);
    });
  }
}
