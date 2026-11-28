from pathlib import Path
import re, sys

try:
    import tinycss2
except ModuleNotFoundError:
    tinycss2 = None

ROOT = Path(__file__).resolve().parents[1]
css = '\n'.join(file.read_text(encoding='utf-8') for file in sorted((ROOT / 'assets/css').glob('*.css')))
errors=[]
notes=[]

defined=set(re.findall(r'(--[\w-]+)\s*:', css))
used=set(re.findall(r'var\((--[\w-]+)', css))
undefined=sorted(used-defined)
if undefined:
    errors.append(f'Variáveis CSS usadas e não definidas: {undefined}')

def check_duplicate_props(selector, body, context='root'):
    props=re.findall(r'([\w-]+)\s*:', body)
    dup=sorted({name for name in props if props.count(name)>1})
    if dup:
        errors.append(f'{context} {selector}: propriedade duplicada no mesmo bloco: {dup}')

if tinycss2:
    stylesheet=tinycss2.parse_stylesheet(css,skip_whitespace=True,skip_comments=True)

    def walk_declarations(content, context):
        declarations=tinycss2.parse_declaration_list(content,skip_comments=True,skip_whitespace=True)
        properties=[]
        for declaration in declarations:
            if declaration.type == 'error':
                errors.append(f'{context}: {declaration.message}')
            elif declaration.type == 'declaration':
                properties.append(declaration.name)
        duplicates=sorted({name for name in properties if properties.count(name)>1})
        if duplicates:
            errors.append(f'{context}: propriedade duplicada no mesmo bloco: {duplicates}')

    def walk(rules, context='root'):
        for rule in rules:
            if rule.type == 'error':
                errors.append(f'Erro CSS em {context}: {rule.message}')
                continue
            if rule.type == 'qualified-rule':
                selector=tinycss2.serialize(rule.prelude).strip()
                walk_declarations(rule.content, f'{context} {selector}')
            elif rule.type == 'at-rule' and rule.content is not None:
                at_rule=f'{context} @{rule.at_keyword} {tinycss2.serialize(rule.prelude).strip()}'.rstrip()
                if rule.lower_at_keyword in {'font-face', 'property'}:
                    walk_declarations(rule.content, at_rule)
                else:
                    nested=tinycss2.parse_rule_list(rule.content,skip_whitespace=True,skip_comments=True)
                    walk(nested, at_rule)

    walk(stylesheet)
else:
    notes.append('tinycss2 ausente; usando auditoria CSS simplificada.')
    for selector, body in re.findall(r'([^{}]+)\{([^{}]*)\}', css):
        selector=selector.strip()
        if selector and not selector.startswith('@'):
            check_duplicate_props(selector, body)

important=css.count('!important')
notes.append(f'Variáveis definidas: {len(defined)} | usadas: {len(used)} | !important: {important}')
if important > 20:
    errors.append(f'Excesso de !important detectado: {important}')

for note in notes:
    print('NOTA:',note)
for error in errors:
    print('ERRO:',error)
if errors:
    sys.exit(1)
print('OK: css_integrity_audit.py não encontrou variável ausente nem declaração inválida.')
