import 'dotenv/config';
import { FrontmatterProperties } from './dist/lib/notion-markdown/models/FrontmatterProperties.js';
import { DatabaseService } from './dist/lib/notion-markdown/services/DatabaseService.js';

async function debugProps() {
  const yamlContent = 'status: "In Progress"\npriority: "High"'; // missing title
  const frontmatter = new FrontmatterProperties(yamlContent);

  console.log('Frontmatter properties:', frontmatter.getProperties());
  console.log('Property mappings:', frontmatter.getPropertyMappings());

  const databaseProperties = frontmatter.toDatabaseProperties();
  console.log('Database properties:', databaseProperties);

  // Get the actual schema
  const databaseService = new DatabaseService({ apiKey: process.env.NOTION_API_KEY });
  const schemaResponse = await databaseService.getDatabaseSchema('26d48583746080d68428d0656175b5b8');

  if (schemaResponse.success) {
    const schema = schemaResponse.data;
    const titleProperty = schema.getTitleProperty();
    console.log('Title property:', titleProperty);
    console.log('Title property name:', titleProperty.name);
    console.log('Title property exists in databaseProperties:', titleProperty.name in databaseProperties);
    console.log('Title property value:', databaseProperties[titleProperty.name]);

    const validation = schema.validatePropertyValues(databaseProperties);
    console.log('Validation result:', validation);
  }
}

debugProps().catch(console.error);