#!/bin/bash

# Build script for notion-markdown library
# Ensures clean builds and proper distribution structure

set -e

echo "🚀 Building notion-markdown library..."

# Clean previous builds
echo "🧹 Cleaning previous builds..."
rm -rf dist/

# Run type checking
echo "🔍 Type checking..."
npm run typecheck

# Run linting
echo "📝 Linting code..."
npm run lint

# Build with Rollup
echo "📦 Building with Rollup..."
npm run build

# Verify build outputs
echo "✅ Verifying build outputs..."

required_files=(
  "dist/index.esm.js"
  "dist/index.cjs.js"
  "dist/index.esm.min.js"
  "dist/index.d.ts"
  "dist/cli.js"
)

for file in "${required_files[@]}"; do
  if [ ! -f "$file" ]; then
    echo "❌ Missing required file: $file"
    exit 1
  else
    echo "✓ Found: $file"
  fi
done

# Check file sizes
echo "📊 Build sizes:"
ls -lh dist/

# Test import capabilities
echo "🧪 Testing import capabilities..."
node -e "
try {
  const lib = require('./dist/index.cjs.js');
  console.log('✓ CommonJS import successful');
  console.log('  Available exports:', Object.keys(lib).slice(0, 5).join(', '), '...');
} catch (e) {
  console.error('❌ CommonJS import failed:', e.message);
  process.exit(1);
}
"

node -e "
import('./dist/index.esm.js').then(lib => {
  console.log('✓ ESM import successful');
  console.log('  Available exports:', Object.keys(lib).slice(0, 5).join(', '), '...');
}).catch(e => {
  console.error('❌ ESM import failed:', e.message);
  process.exit(1);
});
"

echo "🎉 Library build completed successfully!"
echo ""
echo "📋 Next steps:"
echo "  • Test the library: npm run test:unit"
echo "  • Publish to npm: npm publish"
echo "  • Install globally: npm install -g ."