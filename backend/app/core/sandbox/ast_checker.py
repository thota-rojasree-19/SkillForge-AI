import ast
from typing import List, Tuple

PROHIBITED_MODULES = {"os", "subprocess", "sys", "shutil", "socket", "ctypes", "builtins", "importlib"}

class ASTSecurityChecker(ast.NodeVisitor):
    def __init__(self):
        self.errors: List[str] = []

    def visit_Import(self, node: ast.Import):
        for alias in node.names:
            if alias.name.split('.')[0] in PROHIBITED_MODULES:
                self.errors.append(f"Import of prohibited module '{alias.name}' is forbidden.")
        self.generic_visit(node)

    def visit_ImportFrom(self, node: ast.ImportFrom):
        if node.module and node.module.split('.')[0] in PROHIBITED_MODULES:
            self.errors.append(f"Import from prohibited module '{node.module}' is forbidden.")
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call):
        # Disallow eval, exec, open, input, globals, locals
        if isinstance(node.func, ast.Name):
            func_name = node.func.id
            if func_name in {"eval", "exec", "open", "input", "globals", "locals", "compile"}:
                self.errors.append(f"Invocation of built-in function '{func_name}' is forbidden.")
        self.generic_visit(node)

def verify_code_security(code: str) -> Tuple[bool, List[str]]:
    """
    Parses Python code into an Abstract Syntax Tree (AST) and scans for security threats.
    Returns (is_secure, errors_list).
    """
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return False, [f"Syntax Error: {str(e)}"]

    checker = ASTSecurityChecker()
    checker.visit(tree)
    
    # Check if 'handler' is defined
    has_handler = any(
        isinstance(node, ast.FunctionDef) and node.name == "handler" 
        for node in tree.body
    )
    if not has_handler:
        checker.errors.append("Validation Error: Code must define a root 'handler(inputs)' function.")

    return len(checker.errors) == 0, checker.errors
