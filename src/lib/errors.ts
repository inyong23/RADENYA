export enum OperationType {
  CREATE = 'CREATE',
  READ = 'READ',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  LIST = 'LIST',
  GET = 'GET'
}

export const handleLocalDBError = (error: any, operation: OperationType, resource: string) => {
  console.error(`LocalDB Error [${operation}] on ${resource}:`, error);
  // In a real local app, we might want to alert the user if localStorage is full or corrupted
};
