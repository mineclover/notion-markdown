/**
 * PropertyValue Model
 *
 * Handles conversion between raw values and Notion property types
 */

export interface NotionPropertyValue {
  type: string;
  value: any;
}

export interface PropertyValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
}

export class PropertyValue {
  private type: string;
  private value: any;
  private rawValue: any;

  constructor(value: any, type: string, rawValue?: any) {
    this.type = type;
    this.value = value;
    this.rawValue = rawValue !== undefined ? rawValue : value;
  }

  /**
   * Get the property type
   */
  public getType(): string {
    return this.type;
  }

  /**
   * Get the processed value
   */
  public getValue(): any {
    return this.value;
  }

  /**
   * Get the raw input value
   */
  public getRawValue(): any {
    return this.rawValue;
  }

  /**
   * Check if value is empty/null
   */
  public isEmpty(): boolean {
    if (this.value === null || this.value === undefined) {
      return true;
    }

    if (Array.isArray(this.value)) {
      return this.value.length === 0;
    }

    if (typeof this.value === 'string') {
      return this.value.trim() === '';
    }

    if (typeof this.value === 'object') {
      return Object.keys(this.value).length === 0;
    }

    return false;
  }

  /**
   * Convert to Notion property format
   */
  public toNotionProperty(): any {
    if (this.isEmpty()) {
      return null;
    }

    switch (this.type) {
      case 'title':
        return {
          title: [{
            type: 'text',
            text: { content: String(this.value) }
          }]
        };

      case 'rich_text':
        return {
          rich_text: [{
            type: 'text',
            text: { content: String(this.value) }
          }]
        };

      case 'number':
        return { number: this.value };

      case 'checkbox':
        return { checkbox: Boolean(this.value) };

      case 'select':
        return {
          select: typeof this.value === 'string'
            ? { name: this.value }
            : this.value
        };

      case 'multi_select': {
        const options = Array.isArray(this.value) ? this.value : [this.value];
        return {
          multi_select: options.map(option =>
            typeof option === 'string'
              ? { name: option }
              : option
          )
        };
      }

      case 'date':
        if (this.value.start) {
          return { date: this.value };
        }
        return {
          date: {
            start: this.value,
            end: null
          }
        };

      case 'url':
        return { url: String(this.value) };

      case 'email':
        return { email: String(this.value) };

      case 'phone_number':
        return { phone_number: String(this.value) };

      case 'files':
        return { files: Array.isArray(this.value) ? this.value : [] };

      case 'relation': {
        const relations = Array.isArray(this.value) ? this.value : [this.value];
        return {
          relation: relations.map(rel =>
            typeof rel === 'string'
              ? { id: rel }
              : rel
          )
        };
      }

      case 'created_time':
      case 'last_edited_time':
        return this.value; // Read-only properties

      case 'created_by':
      case 'last_edited_by':
        return { id: String(this.value) };

      default:
        return {
          rich_text: [{
            type: 'text',
            text: { content: String(this.value) }
          }]
        };
    }
  }

  /**
   * Validate property value against schema
   */
  public validate(propertySchema?: any): PropertyValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic type validation
    switch (this.type) {
      case 'title':
        if (this.isEmpty()) {
          errors.push('Title property cannot be empty');
        }
        if (typeof this.value !== 'string') {
          errors.push('Title must be a string');
        }
        break;

      case 'number':
        if (!this.isEmpty() && (typeof this.value !== 'number' || isNaN(this.value))) {
          errors.push('Value must be a valid number');
        }
        break;

      case 'checkbox':
        if (!this.isEmpty() && typeof this.value !== 'boolean') {
          warnings.push('Checkbox value will be converted to boolean');
        }
        break;

      case 'select':
        if (!this.isEmpty()) {
          if (typeof this.value !== 'string' && !this.value?.name) {
            errors.push('Select value must be a string or have a name property');
          }

          // Validate against schema options if available
          if (propertySchema?.config?.options) {
            const optionNames = propertySchema.config.options.map((opt: any) => opt.name);
            const valueName = typeof this.value === 'string' ? this.value : this.value?.name;

            if (valueName && !optionNames.includes(valueName)) {
              warnings.push(`Select value '${valueName}' is not in schema options: ${optionNames.join(', ')}`);
            }
          }
        }
        break;

      case 'multi_select':
        if (!this.isEmpty()) {
          if (!Array.isArray(this.value)) {
            errors.push('Multi-select value must be an array');
          } else {
            // Validate each option
            for (const option of this.value) {
              if (typeof option !== 'string' && !option?.name) {
                errors.push('Multi-select options must be strings or have name property');
                break;
              }
            }

            // Validate against schema options if available
            if (propertySchema?.config?.options) {
              const schemaOptionNames = propertySchema.config.options.map((opt: any) => opt.name);
              const valueNames = this.value.map((option: any) =>
                typeof option === 'string' ? option : option?.name
              ).filter(Boolean);

              const invalidOptions = valueNames.filter(name => !schemaOptionNames.includes(name));
              if (invalidOptions.length > 0) {
                warnings.push(`Multi-select values not in schema: ${invalidOptions.join(', ')}`);
              }
            }
          }
        }
        break;

      case 'date':
        if (!this.isEmpty()) {
          let dateValue;

          if (typeof this.value === 'string') {
            dateValue = new Date(this.value);
          } else if (this.value?.start) {
            dateValue = new Date(this.value.start);
          } else {
            errors.push('Date value must be a string or have start property');
            break;
          }

          if (isNaN(dateValue.getTime())) {
            errors.push('Invalid date format');
          }

          // Validate end date if present
          if (this.value?.end) {
            const endDate = new Date(this.value.end);
            if (isNaN(endDate.getTime())) {
              errors.push('Invalid end date format');
            } else if (endDate < dateValue) {
              errors.push('End date cannot be before start date');
            }
          }
        }
        break;

      case 'url':
        if (!this.isEmpty()) {
          try {
            new URL(String(this.value));
          } catch (error) {
            errors.push('Invalid URL format');
          }
        }
        break;

      case 'email':
        if (!this.isEmpty()) {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(String(this.value))) {
            errors.push('Invalid email format');
          }
        }
        break;

      case 'phone_number':
        if (!this.isEmpty()) {
          const phoneRegex = /^[+]?[\d\s\-()]{10,}$/;
          if (!phoneRegex.test(String(this.value))) {
            warnings.push('Phone number format may not be valid');
          }
        }
        break;

      case 'relation':
        if (!this.isEmpty()) {
          const relations = Array.isArray(this.value) ? this.value : [this.value];

          for (const relation of relations) {
            if (typeof relation === 'string') {
              // UUID validation for relation ID
              const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
              if (!uuidRegex.test(relation.replace(/-/g, ''))) {
                errors.push(`Invalid relation ID format: ${relation}`);
              }
            } else if (!relation?.id) {
              errors.push('Relation must have an id property');
            }
          }
        }
        break;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: warnings.length > 0 ? warnings : undefined
    };
  }

  /**
   * Get display value for UI
   */
  public getDisplayValue(): string {
    if (this.isEmpty()) {
      return '';
    }

    switch (this.type) {
      case 'checkbox':
        return this.value ? '✓' : '';

      case 'select':
        return typeof this.value === 'string' ? this.value : this.value?.name || '';

      case 'multi_select':
        if (Array.isArray(this.value)) {
          return this.value
            .map(option => typeof option === 'string' ? option : option?.name || '')
            .filter(Boolean)
            .join(', ');
        }
        return String(this.value);

      case 'date':
        if (typeof this.value === 'string') {
          return this.value;
        }
        if (this.value?.start) {
          return this.value.end
            ? `${this.value.start} - ${this.value.end}`
            : this.value.start;
        }
        return String(this.value);

      case 'relation':
        if (Array.isArray(this.value)) {
          return this.value.length > 0 ? `${this.value.length} related items` : '';
        }
        return this.value?.id ? '1 related item' : '';

      case 'files':
        if (Array.isArray(this.value)) {
          return this.value.length > 0 ? `${this.value.length} files` : '';
        }
        return '';

      default:
        return String(this.value);
    }
  }

  /**
   * Create PropertyValue from raw input value
   */
  public static fromRawValue(rawValue: any, type: string): PropertyValue {
    let processedValue;

    switch (type) {
      case 'number':
        processedValue = rawValue === null || rawValue === undefined ? null : Number(rawValue);
        if (processedValue !== null && isNaN(processedValue)) {
          throw new Error(`Cannot convert '${rawValue}' to number`);
        }
        break;

      case 'checkbox':
        processedValue = Boolean(rawValue);
        break;

      case 'date':
        if (rawValue === null || rawValue === undefined) {
          processedValue = null;
        } else if (typeof rawValue === 'string') {
          const date = new Date(rawValue);
          if (isNaN(date.getTime())) {
            throw new Error(`Invalid date format: ${rawValue}`);
          }
          processedValue = rawValue.includes('T')
            ? rawValue
            : rawValue.split(' ')[0]; // Extract date part only
        } else {
          processedValue = rawValue;
        }
        break;

      case 'multi_select':
        processedValue = Array.isArray(rawValue) ? rawValue : [rawValue];
        break;

      case 'select':
      case 'title':
      case 'rich_text':
      case 'url':
      case 'email':
      case 'phone_number':
        processedValue = rawValue === null || rawValue === undefined ? null : String(rawValue);
        break;

      default:
        processedValue = rawValue;
    }

    return new PropertyValue(processedValue, type, rawValue);
  }

  /**
   * Create PropertyValue from Notion property response
   */
  public static fromNotionProperty(notionProperty: any, type: string): PropertyValue {
    if (!notionProperty || notionProperty === null) {
      return new PropertyValue(null, type);
    }

    let value;

    switch (type) {
      case 'title':
        value = notionProperty.title?.[0]?.text?.content || '';
        break;

      case 'rich_text':
        value = notionProperty.rich_text?.[0]?.text?.content || '';
        break;

      case 'number':
        value = notionProperty.number;
        break;

      case 'checkbox':
        value = notionProperty.checkbox || false;
        break;

      case 'select':
        value = notionProperty.select?.name || null;
        break;

      case 'multi_select':
        value = notionProperty.multi_select?.map((option: any) => option.name) || [];
        break;

      case 'date':
        value = notionProperty.date ? {
          start: notionProperty.date.start,
          end: notionProperty.date.end || null
        } : null;
        break;

      case 'url':
        value = notionProperty.url;
        break;

      case 'email':
        value = notionProperty.email;
        break;

      case 'phone_number':
        value = notionProperty.phone_number;
        break;

      case 'files':
        value = notionProperty.files || [];
        break;

      case 'relation':
        value = notionProperty.relation?.map((rel: any) => rel.id) || [];
        break;

      case 'created_time':
      case 'last_edited_time':
        value = notionProperty;
        break;

      case 'created_by':
      case 'last_edited_by':
        value = notionProperty.id;
        break;

      default:
        value = notionProperty;
    }

    return new PropertyValue(value, type);
  }

  /**
   * Create empty PropertyValue for type
   */
  public static createEmpty(type: string): PropertyValue {
    let emptyValue;

    switch (type) {
      case 'multi_select':
      case 'files':
      case 'relation':
        emptyValue = [];
        break;
      case 'checkbox':
        emptyValue = false;
        break;
      case 'number':
        emptyValue = null;
        break;
      default:
        emptyValue = '';
    }

    return new PropertyValue(emptyValue, type);
  }
}

export default PropertyValue;