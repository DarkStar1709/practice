/**
 * @fileoverview Abstract base repository implementing common CRUD operations.
 *
 * This follows the Repository Pattern which provides:
 * - Abstraction over data access logic
 * - Single point of change for data access
 * - Easier unit testing through dependency injection
 * - Consistent API across all domain entities
 *
 * Design Decision: Using an abstract class instead of interface to provide
 * default implementations while allowing override for specific behaviors.
 */

import { Model, Document, FilterQuery, UpdateQuery, Types } from "mongoose";

/**
 * Abstract base repository class providing generic CRUD operations.
 *
 * @template T - The Mongoose Document type this repository handles
 *
 * This pattern enables:
 * - Code reuse across different model repositories
 * - Consistent error handling
 * - Type-safe database operations
 */
export abstract class BaseRepository<T extends Document> {
  /**
   * The Mongoose model instance for database operations.
   * Protected access allows subclasses to use it directly when needed.
   */
  protected readonly model: Model<T>;

  /**
   * Creates a new repository instance.
   *
   * @param model - The Mongoose model for this repository
   */
  constructor(model: Model<T>) {
    this.model = model;
  }

  /**
   * Creates a new document in the database.
   *
   * @param data - The document data to create
   * @returns The created document
   *
   * Note: This operation is atomic and will throw on validation errors.
   */
  async create(data: Partial<T>): Promise<T> {
    const document = new this.model(data);
    return document.save();
  }

  /**
   * Finds a single document by its MongoDB ObjectId.
   *
   * @param id - The document's ObjectId as string or ObjectId type
   * @returns The document if found, null otherwise
   *
   * Performance: Uses indexed _id field for O(log n) lookup.
   */
  async findById(id: string | Types.ObjectId): Promise<T | null> {
    return this.model.findById(id).exec();
  }

  /**
   * Finds a single document matching the filter criteria.
   *
   * @param filter - MongoDB query filter
   * @returns The first matching document, or null if none found
   */
  async findOne(filter: FilterQuery<T>): Promise<T | null> {
    return this.model.findOne(filter).exec();
  }

  /**
   * Finds all documents matching the filter criteria.
   *
   * @param filter - MongoDB query filter (empty object returns all)
   * @returns Array of matching documents
   *
   * Warning: For large collections, consider pagination.
   */
  async find(filter: FilterQuery<T> = {}): Promise<T[]> {
    return this.model.find(filter).exec();
  }

  /**
   * Updates a document by its ID and returns the updated version.
   *
   * @param id - The document's ObjectId
   * @param update - The update operations to apply
   * @returns The updated document, or null if not found
   *
   * Note: Uses { new: true } to return the modified document.
   */
  async findByIdAndUpdate(
    id: string | Types.ObjectId,
    update: UpdateQuery<T>
  ): Promise<T | null> {
    return this.model.findByIdAndUpdate(id, update, { new: true }).exec();
  }

  /**
   * Deletes a document by its ID.
   *
   * @param id - The document's ObjectId
   * @returns The deleted document, or null if not found
   *
   * Warning: This is a hard delete. Consider soft delete for production.
   */
  async findByIdAndDelete(id: string | Types.ObjectId): Promise<T | null> {
    return this.model.findByIdAndDelete(id).exec();
  }

  /**
   * Checks if a document with the given ID exists.
   *
   * @param id - The document's ObjectId
   * @returns true if document exists, false otherwise
   *
   * Performance: Uses countDocuments which is more efficient than findById
   * when you only need to check existence.
   */
  async exists(id: string | Types.ObjectId): Promise<boolean> {
    const count = await this.model.countDocuments({ _id: id }).exec();
    return count > 0;
  }

  /**
   * Validates if a string is a valid MongoDB ObjectId.
   *
   * @param id - The string to validate
   * @returns true if valid ObjectId format, false otherwise
   *
   * Useful for pre-validation before database queries to avoid
   * CastError exceptions.
   */
  isValidObjectId(id: string): boolean {
    return Types.ObjectId.isValid(id);
  }
}

