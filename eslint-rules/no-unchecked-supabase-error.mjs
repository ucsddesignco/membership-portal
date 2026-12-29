// Supabase returns errors instead of throwing them, so every awaited call has to look at `error`.
// There is no type information here: a call is recognised by its client or by its shape.

const CLIENT_NAME = /supabase|^db$/i
const QUERY_VERBS = new Set(['select', 'insert', 'update', 'upsert', 'delete'])
const WRAPPERS = new Set([
  'ChainExpression',
  'TSAsExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
])

const unwrap = (node) => (node && WRAPPERS.has(node.type) ? unwrap(node.expression) : node)

const propertyName = (member) =>
  member.computed ? member.property.value : member.property.name

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: { description: 'Require the `error` of an awaited Supabase call to be checked' },
    schema: [],
    messages: {
      unchecked: 'Supabase does not throw on failure. Check the `error` of this call.',
    },
  },

  create(context) {
    const { sourceCode } = context

    function findVariable(identifier) {
      for (let scope = sourceCode.getScope(identifier); scope; scope = scope.upper) {
        const variable = scope.set.get(identifier.name)
        if (variable) return variable
      }
      return null
    }

    // The value a variable was declared with, such as `const events = supabase.from('events')`
    function initialValue(identifier) {
      const definition = findVariable(identifier)?.defs[0]
      if (definition?.type !== 'Variable' || definition.node.id.type !== 'Identifier') return null
      return definition.node.init
    }

    // A client, or a query builder made from one
    function isClient(node, seen = new Set()) {
      node = unwrap(node)
      if (!node) return false
      switch (node.type) {
        case 'Identifier': {
          if (CLIENT_NAME.test(node.name)) return true
          if (seen.has(node.name)) return false
          seen.add(node.name)
          return isClient(initialValue(node), seen)
        }
        case 'MemberExpression':
          return isClient(node.object, seen)
        case 'CallExpression':
          return node.callee.type === 'Identifier'
            ? node.callee.name === 'createClient'
            : isClient(node.callee, seen)
        default:
          return false
      }
    }

    // Catches clients with other names: `x.rpc()`, `x.auth.y()`, `x.from(t).select()`
    function looksLikeSupabase(call) {
      let callee = unwrap(call.callee)
      while (callee?.type === 'MemberExpression') {
        const name = propertyName(callee)
        const object = unwrap(callee.object)
        if (name === 'rpc') return true
        if (object.type === 'MemberExpression' && propertyName(object) === 'auth') return true
        if (object.type !== 'CallExpression') return false
        const inner = unwrap(object.callee)
        if (QUERY_VERBS.has(name) && inner.type === 'MemberExpression' && propertyName(inner) === 'from') {
          return true
        }
        callee = inner
      }
      return false
    }

    // `.throwOnError()` makes the call throw, so there is nothing to check
    function throwsOnError(node) {
      for (let call = node; call?.type === 'CallExpression'; call = unwrap(call.callee.object)) {
        if (call.callee.type !== 'MemberExpression') return false
        if (propertyName(call.callee) === 'throwOnError') return true
      }
      return false
    }

    function isSupabaseCall(node) {
      node = unwrap(node)
      if (!node) return false
      if (node.type === 'ConditionalExpression') {
        return isSupabaseCall(node.consequent) || isSupabaseCall(node.alternate)
      }
      // A builder held in a variable and awaited later
      if (node.type === 'Identifier') return isSupabaseCall(initialValue(node))
      if (node.type !== 'CallExpression' || throwsOnError(node)) return false
      return isClient(node.callee) || looksLikeSupabase(node)
    }

    const patternKeepsError = (pattern) =>
      pattern.properties.some(
        (property) => property.type === 'RestElement' || (property.key.name ?? property.key.value) === 'error',
      )

    // True when some use of the variable reads `error` or hands the whole result on
    function variableKeepsError(identifier) {
      const variable = findVariable(identifier)
      if (!variable) return true
      return variable.references.some((reference) => {
        if (!reference.isRead()) return false
        const use = reference.identifier
        const parent = use.parent
        if (parent.type === 'MemberExpression' && parent.object === use) {
          return propertyName(parent) === 'error'
        }
        if (parent.type === 'VariableDeclarator' && parent.id.type === 'ObjectPattern') {
          return patternKeepsError(parent.id)
        }
        return true
      })
    }

    function targetKeepsError(target) {
      if (!target) return false
      if (target.type === 'ObjectPattern') return patternKeepsError(target)
      if (target.type === 'Identifier') return variableKeepsError(target)
      return true
    }

    // True when the value of `node` is thrown away, or kept without its `error`
    function losesError(node) {
      const parent = node.parent
      switch (parent.type) {
        case 'ExpressionStatement':
          return true
        case 'UnaryExpression':
          return parent.operator === 'void'
        case 'VariableDeclarator':
          return !targetKeepsError(parent.id)
        case 'AssignmentExpression':
          return !targetKeepsError(parent.left)
        case 'MemberExpression':
          return propertyName(parent) !== 'error'
        case 'ConditionalExpression':
        case 'LogicalExpression':
          return losesError(parent)
        default:
          // Returned or passed on, so the caller has to check it
          return false
      }
    }

    function checkPromiseAll(node, elements) {
      let target = null
      const parent = node.parent
      if (parent.type === 'VariableDeclarator') target = parent.id
      else if (parent.type === 'AssignmentExpression') target = parent.left
      else if (!losesError(node)) return
      // `const results = await Promise.all(...)` is checked wherever `results` is used
      if (target && target.type !== 'ArrayPattern') return

      elements.forEach((element, index) => {
        if (!isSupabaseCall(element)) return
        if (!targetKeepsError(target?.elements[index])) {
          context.report({ node: element, messageId: 'unchecked' })
        }
      })
    }

    return {
      AwaitExpression(node) {
        const value = unwrap(node.argument)
        const isPromiseAll =
          value.type === 'CallExpression' &&
          value.callee.type === 'MemberExpression' &&
          value.callee.object.name === 'Promise' &&
          propertyName(value.callee) === 'all'

        if (isPromiseAll) {
          const list = value.arguments[0]
          if (list?.type === 'ArrayExpression') checkPromiseAll(node, list.elements)
        } else if (isSupabaseCall(value) && losesError(node)) {
          context.report({ node, messageId: 'unchecked' })
        }
      },
    }
  },
}

export default rule
