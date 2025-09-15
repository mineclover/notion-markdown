import { describe, it, expect, beforeEach } from 'vitest';
import { DatabaseSchema, DatabaseProperty } from '../../../lib/notion-markdown/core/models/DatabaseSchema.js';

/**
 * Unit Tests for DatabaseSchema
 *
 * Tests database schema validation and property management
 */

describe('DatabaseSchema', () => {
  let schema: DatabaseSchema;
  let sampleProperties: DatabaseProperty[];

  beforeEach(() => {
    sampleProperties = [
      {
        id: 'title-1',
        name: 'Title',
        type: 'title',
      },
      {
        id: 'status-1',
        name: 'Status',
        type: 'select',
        config: {
          options: [
            { id: 'in-progress', name: 'In Progress', color: 'yellow' },
            { id: 'done', name: 'Done', color: 'green' },
            { id: 'not-started', name: 'Not Started', color: 'red' },
          ],
        },
      },
      {
        id: 'priority-1',
        name: 'Priority',
        type: 'number',
      },
      {
        id: 'due-date-1',
        name: 'Due Date',
        type: 'date',
      },
      {
        id: 'completed-1',
        name: 'Completed',
        type: 'checkbox',
      },
    ];

    schema = new DatabaseSchema(
      'test-database-id',
      'Test Database',
      'A test database schema',
      sampleProperties,
      new Date('2025-01-01'),
      new Date('2025-01-02')
    );
  });

  describe('constructor', () => {
    it('should create instance with required parameters', () => {
      const basicSchema = new DatabaseSchema('id', 'title', 'desc');

      expect(basicSchema.id).toBe('id');
      expect(basicSchema.title).toBe('title');
      expect(basicSchema.description).toBe('desc');
      expect(basicSchema.getProperties()).toEqual([]);
    });

    it('should create instance with full parameters', () => {
      expect(schema.id).toBe('test-database-id');
      expect(schema.title).toBe('Test Database');
      expect(schema.description).toBe('A test database schema');
      expect(schema.getProperties()).toHaveLength(5);
    });

    it('should set default dates if not provided', () => {
      const schemaWithDefaults = new DatabaseSchema('id', 'title');

      expect(schemaWithDefaults.createdTime).toBeInstanceOf(Date);
      expect(schemaWithDefaults.lastEditedTime).toBeInstanceOf(Date);
    });
  });

  describe('property management', () => {
    it('should get all properties', () => {
      const properties = schema.getProperties();

      expect(properties).toHaveLength(5);
      expect(properties[0].name).toBe('Title');
      expect(properties[1].name).toBe('Status');
    });

    it('should get property by name', () => {
      const titleProperty = schema.getProperty('Title');

      expect(titleProperty).toBeDefined();
      expect(titleProperty!.type).toBe('title');
      expect(titleProperty!.id).toBe('title-1');
    });

    it('should get property by ID', () => {
      const statusProperty = schema.getPropertyById('status-1');

      expect(statusProperty).toBeDefined();
      expect(statusProperty!.name).toBe('Status');
      expect(statusProperty!.type).toBe('select');
    });

    it('should return undefined for non-existent property', () => {
      expect(schema.getProperty('NonExistent')).toBeUndefined();
      expect(schema.getPropertyById('invalid-id')).toBeUndefined();
    });

    it('should set/update property', () => {
      const newProperty: DatabaseProperty = {
        id: 'new-prop',
        name: 'New Property',
        type: 'rich_text',
      };

      schema.setProperty(newProperty);

      expect(schema.getProperty('New Property')).toEqual(newProperty);
      expect(schema.getProperties()).toHaveLength(6);
    });

    it('should update existing property', () => {
      const updatedProperty: DatabaseProperty = {
        id: 'title-1',
        name: 'Title',
        type: 'title',
        description: 'Updated description',
      };

      schema.setProperty(updatedProperty);

      expect(schema.getProperty('Title')!.description).toBe('Updated description');
      expect(schema.getProperties()).toHaveLength(5); // No new property added
    });

    it('should remove property', () => {
      const removed = schema.removeProperty('Priority');

      expect(removed).toBe(true);
      expect(schema.getProperty('Priority')).toBeUndefined();
      expect(schema.getProperties()).toHaveLength(4);
    });

    it('should return false when removing non-existent property', () => {
      const removed = schema.removeProperty('NonExistent');

      expect(removed).toBe(false);
      expect(schema.getProperties()).toHaveLength(5);
    });

    it('should get property names', () => {
      const names = schema.getPropertyNames();

      expect(names).toEqual(['Title', 'Status', 'Priority', 'Due Date', 'Completed']);
    });

    it('should check property existence', () => {
      expect(schema.hasProperty('Title')).toBe(true);
      expect(schema.hasProperty('NonExistent')).toBe(false);
    });

    it('should get properties by type', () => {
      const selectProperties = schema.getPropertiesByType('select');

      expect(selectProperties).toHaveLength(1);
      expect(selectProperties[0].name).toBe('Status');
    });

    it('should get title property', () => {
      const titleProperty = schema.getTitleProperty();

      expect(titleProperty).toBeDefined();
      expect(titleProperty!.name).toBe('Title');
      expect(titleProperty!.type).toBe('title');
    });
  });

  describe('select options', () => {
    it('should get select options for property', () => {
      const options = schema.getPropertyOptions('Status');

      expect(options).toHaveLength(3);
      expect(options[0]).toEqual({
        id: 'in-progress',
        name: 'In Progress',
        color: 'yellow',
      });
    });

    it('should return empty array for non-select property', () => {
      const options = schema.getPropertyOptions('Title');

      expect(options).toEqual([]);
    });

    it('should return empty array for non-existent property', () => {
      const options = schema.getPropertyOptions('NonExistent');

      expect(options).toEqual([]);
    });

    it('should check if select option exists', () => {
      expect(schema.hasSelectOption('Status', 'In Progress')).toBe(true);
      expect(schema.hasSelectOption('Status', 'Invalid Option')).toBe(false);
      expect(schema.hasSelectOption('Title', 'Any Value')).toBe(false);
    });
  });

  describe('statistics', () => {
    it('should calculate database statistics', () => {
      const stats = schema.getStats();

      expect(stats.totalProperties).toBe(5);
      expect(stats.hasTitle).toBe(true);
      expect(stats.selectProperties).toBe(1); // Only 'Status' is select
      expect(stats.relationProperties).toBe(0);
      expect(stats.formulaProperties).toBe(0);

      expect(stats.propertyTypeCount).toEqual({
        title: 1,
        select: 1,
        number: 1,
        date: 1,
        checkbox: 1,
      });
    });

    it('should handle schema without title property', () => {
      const noTitleSchema = new DatabaseSchema('id', 'title', '', [
        { id: 'prop-1', name: 'Property 1', type: 'rich_text' }
      ]);

      const stats = noTitleSchema.getStats();

      expect(stats.hasTitle).toBe(false);
      expect(stats.totalProperties).toBe(1);
    });
  });

  describe('schema validation', () => {
    it('should validate correct schema', () => {
      const validation = schema.validateSchema();

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should detect missing title property', () => {
      const noTitleSchema = new DatabaseSchema('id', 'title', '', [
        { id: 'prop-1', name: 'Property 1', type: 'rich_text' }
      ]);

      const validation = noTitleSchema.validateSchema();

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Database must have exactly one title property');
    });

    it('should detect multiple title properties', () => {
      const multiTitleSchema = new DatabaseSchema('id', 'title', '', [
        { id: 'title-1', name: 'Title 1', type: 'title' },
        { id: 'title-2', name: 'Title 2', type: 'title' },
      ]);

      const validation = multiTitleSchema.validateSchema();

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Database cannot have multiple title properties');
    });

    it('should validate individual properties', () => {
      const invalidSchema = new DatabaseSchema('id', 'title', '', [
        { id: '', name: '', type: 'title' }, // Invalid property
        { id: 'valid', name: 'Valid', type: 'select', config: { options: [] } }, // Warning
      ]);

      const validation = invalidSchema.validateSchema();

      expect(validation.isValid).toBe(false);
      expect(validation.errors.some(err => err.includes('Property name cannot be empty'))).toBe(true);
      expect(validation.warnings?.some(warn => warn.includes('has no options defined'))).toBe(true);
    });
  });

  describe('property validation', () => {
    it('should validate valid property', () => {
      const validProperty: DatabaseProperty = {
        id: 'valid-id',
        name: 'Valid Property',
        type: 'rich_text',
      };

      const validation = schema.validateProperty(validProperty);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should detect empty property name', () => {
      const invalidProperty: DatabaseProperty = {
        id: 'valid-id',
        name: '',
        type: 'title',
      };

      const validation = schema.validateProperty(invalidProperty);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Property name cannot be empty');
    });

    it('should detect empty property ID', () => {
      const invalidProperty: DatabaseProperty = {
        id: '',
        name: 'Valid Name',
        type: 'title',
      };

      const validation = schema.validateProperty(invalidProperty);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Property ID cannot be empty');
    });

    it('should validate select property options', () => {
      const selectWithoutOptions: DatabaseProperty = {
        id: 'select-id',
        name: 'Select Property',
        type: 'select',
      };

      const validation = schema.validateProperty(selectWithoutOptions);

      expect(validation.isValid).toBe(true);
      expect(validation.warnings?.some(warn => warn.includes('has no options defined'))).toBe(true);
    });

    it('should detect duplicate select options', () => {
      const selectWithDuplicates: DatabaseProperty = {
        id: 'select-id',
        name: 'Select Property',
        type: 'select',
        config: {
          options: [
            { id: 'opt-1', name: 'Option A' },
            { id: 'opt-2', name: 'Option A' }, // Duplicate name
          ],
        },
      };

      const validation = schema.validateProperty(selectWithDuplicates);

      expect(validation.isValid).toBe(false);
      expect(validation.errors.some(err => err.includes('Duplicate option names'))).toBe(true);
    });
  });

  describe('property value validation', () => {
    it('should validate correct property values', () => {
      const propertyValues = {
        Title: 'Test Page',
        Status: 'In Progress',
        Priority: 5,
        Completed: false,
      };

      const validation = schema.validatePropertyValues(propertyValues);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
    });

    it('should detect missing title property', () => {
      const propertyValues = {
        Status: 'In Progress',
        Priority: 5,
      };

      const validation = schema.validatePropertyValues(propertyValues);

      expect(validation.isValid).toBe(false);
      expect(validation.missingProperties).toContain('Title');
    });

    it('should detect extra properties', () => {
      const propertyValues = {
        Title: 'Test Page',
        Status: 'In Progress',
        UnknownProperty: 'Some value',
        AnotherUnknown: 'Another value',
      };

      const validation = schema.validatePropertyValues(propertyValues);

      expect(validation.extraProperties).toContain('UnknownProperty');
      expect(validation.extraProperties).toContain('AnotherUnknown');
    });

    it('should handle empty title values', () => {
      const propertyValues = {
        Title: '',
        Status: 'In Progress',
      };

      const validation = schema.validatePropertyValues(propertyValues);

      expect(validation.isValid).toBe(false);
      expect(validation.missingProperties).toContain('Title');
    });
  });

  describe('property mapping suggestions', () => {
    it('should suggest exact matches', () => {
      const inputKeys = ['title', 'status', 'priority'];
      const suggestions = schema.suggestPropertyMappings(inputKeys);

      expect(suggestions.title).toContain('Title');
      expect(suggestions.status).toContain('Status');
      expect(suggestions.priority).toContain('Priority');
    });

    it('should suggest case-insensitive matches', () => {
      const inputKeys = ['TITLE', 'Status', 'due_DATE'];
      const suggestions = schema.suggestPropertyMappings(inputKeys);

      expect(suggestions.TITLE).toContain('Title');
      expect(suggestions.Status).toContain('Status');
      expect(suggestions.due_DATE).toContain('Due Date');
    });

    it('should suggest partial matches', () => {
      const inputKeys = ['due', 'complete'];
      const suggestions = schema.suggestPropertyMappings(inputKeys);

      expect(suggestions.due).toContain('Due Date');
      expect(suggestions.complete).toContain('Completed');
    });

    it('should handle fuzzy matching', () => {
      const inputKeys = ['titel', 'stat', 'complet'];
      const suggestions = schema.suggestPropertyMappings(inputKeys);

      // These should match with reasonable similarity scores
      expect(suggestions.titel).toContain('Title');
      expect(suggestions.stat).toContain('Status');
      expect(suggestions.complet).toContain('Completed');
    });

    it('should not suggest poor matches', () => {
      const inputKeys = ['completely_different', 'xyz'];
      const suggestions = schema.suggestPropertyMappings(inputKeys);

      expect(suggestions.completely_different || []).toHaveLength(0);
      expect(suggestions.xyz || []).toHaveLength(0);
    });
  });

  describe('fromNotionResponse', () => {
    it('should create schema from Notion API response', () => {
      const apiResponse = {
        id: 'database-123',
        title: [{ text: { content: 'API Database' } }],
        description: [{ text: { content: 'From API' } }],
        created_time: '2025-01-01T00:00:00Z',
        last_edited_time: '2025-01-02T00:00:00Z',
        url: 'https://notion.so/database-123',
        is_inline: false,
        properties: {
          'Title': {
            id: 'title-prop',
            type: 'title',
            title: {},
          },
          'Status': {
            id: 'status-prop',
            type: 'select',
            select: {
              options: [
                { id: 'opt-1', name: 'Draft', color: 'gray' },
                { id: 'opt-2', name: 'Published', color: 'green' },
              ],
            },
          },
        },
      };

      const schema = DatabaseSchema.fromNotionResponse(apiResponse);

      expect(schema.id).toBe('database-123');
      expect(schema.title).toBe('API Database');
      expect(schema.description).toBe('From API');
      expect(schema.url).toBe('https://notion.so/database-123');
      expect(schema.isInline).toBe(false);

      const properties = schema.getProperties();
      expect(properties).toHaveLength(2);

      const titleProp = schema.getProperty('Title');
      expect(titleProp!.type).toBe('title');

      const statusProp = schema.getProperty('Status');
      expect(statusProp!.type).toBe('select');
      expect(statusProp!.config!.options).toHaveLength(2);
    });

    it('should handle response with missing optional fields', () => {
      const minimalResponse = {
        id: 'minimal-db',
        properties: {},
      };

      const schema = DatabaseSchema.fromNotionResponse(minimalResponse);

      expect(schema.id).toBe('minimal-db');
      expect(schema.title).toBe('Untitled Database');
      expect(schema.description).toBe('');
      expect(schema.getProperties()).toHaveLength(0);
    });
  });

  describe('JSON serialization', () => {
    it('should convert to JSON with all data', () => {
      const json = schema.toJSON();

      expect(json).toMatchObject({
        id: 'test-database-id',
        title: 'Test Database',
        description: 'A test database schema',
        properties: expect.any(Array),
        createdTime: expect.any(String),
        lastEditedTime: expect.any(String),
        stats: expect.any(Object),
        validation: expect.any(Object),
      });
    });
  });

  describe('createTestSchema', () => {
    it('should create a valid test schema', () => {
      const testSchema = DatabaseSchema.createTestSchema();

      expect(testSchema.id).toBe('test-database-id');
      expect(testSchema.title).toBe('Test Database');
      expect(testSchema.getProperties()).toHaveLength(5);

      const validation = testSchema.validateSchema();
      expect(validation.isValid).toBe(true);
    });
  });
});