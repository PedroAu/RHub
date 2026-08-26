from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor


ROOT = Path('/Users/pedroaugusto/Documents/RHub')
OUT = ROOT / 'output' / 'pdf'
DOCX_PATH = OUT / 'proposta-trilha-atendimento-operacao-cultura-15p.docx'

NAVY = '0B2545'
BLUE = '1F4D78'
ACCENT = '2E74B5'
LIGHT_BLUE = 'E8EEF5'
LIGHT_GRAY = 'F2F4F7'
MID_GRAY = '667085'
INK = '1D2939'
GREEN = '1F6B4F'
GOLD = '7A5A00'
WHITE = 'FFFFFF'


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn('w:shd'))
    if shd is None:
        shd = OxmlElement('w:shd')
        tc_pr.append(shd)
    shd.set(qn('w:fill'), fill)
    shd.set(qn('w:val'), 'clear')


def set_cell_margins(cell, top=100, start=140, bottom=100, end=140):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in('w:tcMar')
    if tc_mar is None:
        tc_mar = OxmlElement('w:tcMar')
        tc_pr.append(tc_mar)
    for m, v in [('top', top), ('start', start), ('bottom', bottom), ('end', end)]:
        node = tc_mar.find(qn(f'w:{m}'))
        if node is None:
            node = OxmlElement(f'w:{m}')
            tc_mar.append(node)
        node.set(qn('w:w'), str(v))
        node.set(qn('w:type'), 'dxa')


def set_cell_border(cell, **kwargs):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in('w:tcBorders')
    if borders is None:
        borders = OxmlElement('w:tcBorders')
        tc_pr.append(borders)
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        if edge not in kwargs:
            continue
        tag = f'w:{edge}'
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        for key in ['val', 'sz', 'space', 'color']:
            if key in kwargs[edge]:
                element.set(qn(f'w:{key}'), str(kwargs[edge][key]))


def set_table_widths(table, widths_dxa):
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    tbl_w = tbl_pr.find(qn('w:tblW'))
    if tbl_w is None:
        tbl_w = OxmlElement('w:tblW')
        tbl_pr.append(tbl_w)
    tbl_w.set(qn('w:w'), str(sum(widths_dxa)))
    tbl_w.set(qn('w:type'), 'dxa')
    tbl_ind = tbl_pr.find(qn('w:tblInd'))
    if tbl_ind is None:
        tbl_ind = OxmlElement('w:tblInd')
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn('w:w'), '120')
    tbl_ind.set(qn('w:type'), 'dxa')

    grid = tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement('w:gridCol')
        col.set(qn('w:w'), str(width))
        grid.append(col)
    for row in table.rows:
        for idx, cell in enumerate(row.cells):
            cell.width = Inches(widths_dxa[idx] / 1440)
            tc_pr = cell._tc.get_or_add_tcPr()
            tc_w = tc_pr.find(qn('w:tcW'))
            if tc_w is None:
                tc_w = OxmlElement('w:tcW')
                tc_pr.append(tc_w)
            tc_w.set(qn('w:w'), str(widths_dxa[idx]))
            tc_w.set(qn('w:type'), 'dxa')
            set_cell_margins(cell)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def set_run_font(run, name='Aptos', size=10.5, color=INK, bold=False, italic=False):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), name)
    run._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), name)
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    run.bold = bold
    run.italic = italic


def style_paragraph(p, before=0, after=6, line=1.1, align=None):
    pf = p.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line
    if align is not None:
        p.alignment = align


def set_cell_text(cell, text, *, bold=False, color=INK, size=9.5, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.text = ''
    p = cell.paragraphs[0]
    style_paragraph(p, after=0, line=1.08, align=align)
    run = p.add_run(text)
    set_run_font(run, size=size, color=color, bold=bold)


def add_hyperlink(paragraph, text, url, color=ACCENT):
    part = paragraph.part
    rid = part.relate_to(url, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', is_external=True)
    hyperlink = OxmlElement('w:hyperlink')
    hyperlink.set(qn('r:id'), rid)
    new_run = OxmlElement('w:r')
    rpr = OxmlElement('w:rPr')
    color_el = OxmlElement('w:color')
    color_el.set(qn('w:val'), color)
    rpr.append(color_el)
    underline = OxmlElement('w:u')
    underline.set(qn('w:val'), 'single')
    rpr.append(underline)
    size = OxmlElement('w:sz')
    size.set(qn('w:val'), '19')
    rpr.append(size)
    new_run.append(rpr)
    text_el = OxmlElement('w:t')
    text_el.text = text
    new_run.append(text_el)
    hyperlink.append(new_run)
    paragraph._p.append(hyperlink)


def add_field(paragraph, field):
    run = paragraph.add_run()
    fld_char1 = OxmlElement('w:fldChar')
    fld_char1.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = field
    fld_char2 = OxmlElement('w:fldChar')
    fld_char2.set(qn('w:fldCharType'), 'end')
    run._r.append(fld_char1)
    run._r.append(instr)
    run._r.append(fld_char2)


def add_bullet(doc, text, level=0):
    p = doc.add_paragraph(style='List Bullet' if level == 0 else 'List Bullet 2')
    style_paragraph(p, after=4, line=1.12)
    if level == 0:
        p.paragraph_format.left_indent = Inches(0.5)
        p.paragraph_format.first_line_indent = Inches(-0.25)
    else:
        p.paragraph_format.left_indent = Inches(0.8)
        p.paragraph_format.first_line_indent = Inches(-0.2)
    run = p.add_run(text)
    set_run_font(run, size=10.5)
    return p


def add_numbered(doc, text):
    p = doc.add_paragraph(style='List Number')
    style_paragraph(p, after=4, line=1.12)
    p.paragraph_format.left_indent = Inches(0.5)
    p.paragraph_format.first_line_indent = Inches(-0.25)
    run = p.add_run(text)
    set_run_font(run, size=10.5)
    return p


def add_heading(doc, text, level=1):
    p = doc.add_paragraph(style=f'Heading {level}')
    style_paragraph(p, before=16 if level == 1 else 10, after=8 if level == 1 else 5, line=1.0)
    run = p.add_run(text)
    set_run_font(run, size=16 if level == 1 else 12.5, color=ACCENT if level < 3 else BLUE, bold=True)
    return p


def add_body(doc, text, *, bold_prefix=None, italic=False, color=INK, after=6, align=None):
    p = doc.add_paragraph()
    style_paragraph(p, after=after, line=1.1, align=align)
    if bold_prefix and text.startswith(bold_prefix):
        first = p.add_run(bold_prefix)
        set_run_font(first, size=10.5, color=color, bold=True)
        rest = p.add_run(text[len(bold_prefix):])
        set_run_font(rest, size=10.5, color=color, italic=italic)
    else:
        run = p.add_run(text)
        set_run_font(run, size=10.5, color=color, italic=italic)
    return p


def add_callout(doc, label, text, fill=LIGHT_BLUE, label_color=NAVY):
    table = doc.add_table(rows=1, cols=1)
    set_table_widths(table, [9360])
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    set_cell_border(cell, top={'val': 'single', 'sz': '6', 'color': ACCENT}, bottom={'val': 'single', 'sz': '6', 'color': ACCENT}, left={'val': 'single', 'sz': '6', 'color': ACCENT}, right={'val': 'single', 'sz': '6', 'color': ACCENT})
    p = cell.paragraphs[0]
    style_paragraph(p, after=0, line=1.1)
    r1 = p.add_run(label + ' ')
    set_run_font(r1, size=10.5, color=label_color, bold=True)
    r2 = p.add_run(text)
    set_run_font(r2, size=10.5, color=INK)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def add_page_break(doc):
    p = doc.add_paragraph()
    p.add_run().add_break(WD_BREAK.PAGE)


def configure_styles(doc):
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.0)
    section.left_margin = Cm(2.2)
    section.right_margin = Cm(2.0)
    section.header_distance = Cm(1.0)
    section.footer_distance = Cm(1.0)
    styles = doc.styles
    normal = styles['Normal']
    normal.font.name = 'Aptos'
    normal._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), 'Aptos')
    normal._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), 'Aptos')
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.1
    for name, size, color, before, after in [
        ('Heading 1', 16, ACCENT, 16, 8),
        ('Heading 2', 12.5, ACCENT, 10, 5),
        ('Heading 3', 11.5, BLUE, 8, 4),
    ]:
        st = styles[name]
        st.font.name = 'Aptos Display'
        st._element.get_or_add_rPr().rFonts.set(qn('w:ascii'), 'Aptos Display')
        st._element.get_or_add_rPr().rFonts.set(qn('w:hAnsi'), 'Aptos Display')
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = RGBColor.from_string(color)
        st.paragraph_format.space_before = Pt(before)
        st.paragraph_format.space_after = Pt(after)
        st.paragraph_format.keep_with_next = True


def add_header_footer(doc):
    section = doc.sections[0]
    header = section.header
    p = header.paragraphs[0]
    style_paragraph(p, after=0, line=1.0)
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = p.add_run('RH CURSOS  |  PROPOSTA COMERCIAL')
    set_run_font(r, size=8.5, color=MID_GRAY, bold=True)
    p_pr = p._p.get_or_add_pPr()
    p_bdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), '6')
    bottom.set(qn('w:space'), '4')
    bottom.set(qn('w:color'), LIGHT_BLUE)
    p_bdr.append(bottom)
    p_pr.append(p_bdr)

    footer = section.footer
    fp = footer.paragraphs[0]
    style_paragraph(fp, after=0, line=1.0)
    fp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = fp.add_run('Trilha Atendimento, Operação e Cultura  |  Página ')
    set_run_font(r, size=8, color=MID_GRAY)
    add_field(fp, 'PAGE')


def add_title_block(doc):
    p = doc.add_paragraph()
    style_paragraph(p, before=10, after=2, line=1.0)
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = p.add_run('RH CURSOS')
    set_run_font(r, size=11, color=ACCENT, bold=True)
    p = doc.add_paragraph()
    style_paragraph(p, before=30, after=8, line=0.95)
    r = p.add_run('Trilha de 4 Cursos\npara Atendimento, Operação e Cultura')
    set_run_font(r, name='Aptos Display', size=29, color=NAVY, bold=True)
    p = doc.add_paragraph()
    style_paragraph(p, after=16, line=1.1)
    r = p.add_run('Proposta comercial para uma turma In Company de 15 pessoas')
    set_run_font(r, size=13, color=BLUE)
    add_callout(doc, 'Proposta de valor.', 'Uma trilha aplicada para transformar atendimento, controles e práticas de gestão em rotinas mais claras, consistentes e alinhadas à cultura da organização.', fill='F4F6F9')

    table = doc.add_table(rows=6, cols=2)
    set_table_widths(table, [2900, 6460])
    metadata = [
        ('Contratante', 'Definição comercial na etapa de contratação'),
        ('Público', '15 participantes'),
        ('Formato recomendado', 'In Company presencial; alternativa telepresencial'),
        ('Carga horária', '24 horas - 4 cursos independentes'),
        ('Modelo RHub', 'Oferta in_company | precificação por_grupo'),
        ('Emissão / validade', '20/08/2026 | válida por 30 dias corridos'),
    ]
    for i, (label, value) in enumerate(metadata):
        set_cell_shading(table.cell(i, 0), LIGHT_BLUE)
        set_cell_text(table.cell(i, 0), label.upper(), bold=True, color=NAVY, size=8.8)
        set_cell_text(table.cell(i, 1), value, size=9.8)
    add_body(doc, 'Referência comercial: TRILHA-INCOMPANY-15 | Revisão 02', color=MID_GRAY, italic=True, after=0)


def add_module_table(doc):
    table = doc.add_table(rows=1, cols=5)
    set_table_widths(table, [800, 1950, 900, 3050, 2660])
    headers = ['Curso', 'Tema', 'Carga', 'Conteúdos centrais', 'Aplicação / saída']
    for i, h in enumerate(headers):
        set_cell_shading(table.cell(0, i), NAVY)
        set_cell_text(table.cell(0, i), h, bold=True, color=WHITE, size=9.2)
    rows = [
        ('1', 'Atendimento ao cliente', '4h', 'Jornada; escuta ativa; linguagem; triagem; registro; prazos; escalonamento; tratamento de reclamações.', 'Fluxo de atendimento e matriz de reclamações.'),
        ('2', 'Frequência e vale-transporte (VT)', '6h', 'Frequência/jornada; concessão, gestão e conferência do VT; responsabilidades; evidências e ocorrências.', 'Checklist de frequência e fluxo de controle do VT.'),
        ('3', 'Cargos e plano de carreira', '8h', 'Estudo de cargos; atribuições; competências; níveis; critérios de evolução; desenvolvimento; referência à CBO.', 'Matriz de cargos, níveis e critérios de desenvolvimento.'),
        ('4', 'Compliance e cultura organizacional', '6h', 'Integridade; ética; conflitos de interesse; canais; LGPD no cotidiano; liderança e coerência cultural.', 'Plano de ação de cultura e integridade.'),
    ]
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            set_cell_text(cells[i], value, size=8.8, align=WD_ALIGN_PARAGRAPH.LEFT if i not in (0, 2) else WD_ALIGN_PARAGRAPH.CENTER)
            if i == 0:
                set_cell_shading(cells[i], LIGHT_GRAY)
    for row in table.rows:
        for cell in row.cells:
            set_cell_border(cell, top={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, bottom={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, left={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, right={'val': 'single', 'sz': '4', 'color': 'D0D5DD'})


def add_document():
    doc = Document()
    configure_styles(doc)
    add_header_footer(doc)

    add_title_block(doc)
    add_page_break(doc)

    add_heading(doc, '1. Contexto e objetivo')
    add_body(doc, 'A presente proposta responde a quatro necessidades integradas: elevar a qualidade do atendimento ao cliente; organizar o controle de frequência e do vale-transporte (VT); apoiar o estudo de cargos e a construção de planos de carreira; e fortalecer compliance e cultura organizacional.')
    add_body(doc, 'A trilha foi desenhada para uma turma fechada de 15 pessoas, com foco em aplicação prática. O participante não recebe apenas conteúdo: trabalha sobre situações do cotidiano e sai com instrumentos que podem ser adaptados à rotina da organização.')
    add_callout(doc, 'Resultado esperado.', 'Ao final, a equipe deverá compartilhar linguagem, critérios e responsabilidades para atender melhor, registrar rotinas, dar visibilidade à evolução profissional e agir com mais integridade e previsibilidade.', fill='EAF4EF', label_color=GREEN)

    add_heading(doc, '2. Estrutura da trilha: 4 cursos independentes', level=1)
    add_module_table(doc)
    add_body(doc, 'A carga horária sugerida é de 24 horas. Os cursos podem ser contratados em conjunto, como trilha completa, ou separadamente, conforme a prioridade do contratante.', color=MID_GRAY, italic=True)

    add_heading(doc, '3. Objetivos de aprendizagem', level=1)
    for text in [
        'Aplicar princípios de atendimento, escuta e tratamento de reclamações com registro e encaminhamento consistentes.',
        'Reconhecer responsabilidades e evidências mínimas para rotinas de frequência, jornada e controle de vale-transporte (VT).',
        'Estruturar uma leitura inicial de cargos por atividades, responsabilidades, competências e níveis de complexidade.',
        'Relacionar desenvolvimento profissional, critérios de carreira e conversas de evolução com a realidade do trabalho.',
        'Identificar comportamentos, riscos e canais que sustentam uma cultura de integridade, respeito e proteção de dados.',
        'Converter os aprendizados em um plano de ação com responsáveis, prioridades e próximos passos.',
    ]:
        add_bullet(doc, text)

    add_page_break(doc)
    add_heading(doc, '4. Detalhamento dos cursos')
    add_heading(doc, 'Curso 1 - Atendimento ao cliente | 4 horas', level=2)
    add_body(doc, 'Foco: criar um padrão de atendimento que preserve a relação com o cliente e gere informação para melhoria do serviço.')
    for text in [
        'Jornada, pontos de contato e expectativas do cliente.',
        'Escuta ativa, comunicação assertiva, empatia e linguagem adequada ao canal.',
        'Triagem de solicitações, dúvidas, reclamações e situações críticas.',
        'Registro, prazos de retorno, escalonamento e encerramento da demanda.',
        'Tratamento de causa, reincidência e aprendizagem a partir das reclamações.',
        'Simulações de atendimento e construção de respostas consistentes.',
    ]:
        add_bullet(doc, text)
    add_callout(doc, 'Saída prática.', 'Fluxo simplificado de atendimento e matriz de tratamento de reclamações, com critérios de encaminhamento e retorno.', fill='F4F6F9')

    add_heading(doc, 'Curso 2 - Controle de frequência e vale-transporte (VT) | 6 horas', level=2)
    add_body(doc, 'Foco: reduzir falhas de registro e de concessão, organizando o que deve ser solicitado, conferido e documentado nas rotinas de frequência e vale-transporte.')
    for text in [
        'Responsabilidades no controle de presença, jornada e ocorrências.',
        'Evidências, conferência e tratamento de inconsistências.',
        'Visão geral dos cuidados relacionados a registros eletrônicos de ponto e aos procedimentos internos aplicáveis.',
        'Vale-transporte: solicitação, concessão, atualização cadastral, conferência e tratamento de ocorrências.',
        'Integração entre frequência, deslocamento, registros e responsabilidades das áreas envolvidas.',
        'Exercício de construção de checklist de frequência e fluxo de controle do VT.',
    ]:
        add_bullet(doc, text)
    add_callout(doc, 'Saída prática.', 'Checklist de frequência e fluxo de controle do vale-transporte, com pontos de conferência, responsáveis e tratamento de ocorrências.', fill='FFF7E6', label_color=GOLD)

    add_heading(doc, 'Curso 3 - Estudo de cargos e planos de carreira | 8 horas', level=2)
    add_body(doc, 'Foco: transformar atividades e responsabilidades em critérios mais claros de desenvolvimento, movimentação e conversa de carreira.')
    for text in [
        'Levantamento de atividades, entregas, responsabilidades e interfaces.',
        'Diferença entre cargo, função, ocupação, competência e nível de complexidade.',
        'Construção de famílias de cargos e níveis de evolução.',
        'Critérios de progressão: domínio técnico, autonomia, escopo, impacto e comportamento.',
        'Plano de desenvolvimento individual conectado ao trabalho real.',
        'Uso da CBO como referência descritiva e de nomenclatura, sem substituir a análise interna da organização.',
    ]:
        add_bullet(doc, text)
    add_callout(doc, 'Saída prática.', 'Matriz inicial de cargos, níveis e critérios de desenvolvimento para validação interna do contratante.', fill='F4F6F9')

    add_heading(doc, 'Curso 4 - Compliance e cultura organizacional | 6 horas', level=2)
    add_body(doc, 'Foco: aproximar ética, conformidade, proteção de dados e comportamento cotidiano, evitando que compliance fique restrito a documentos formais.')
    for text in [
        'Integridade, ética, responsabilidade e coerência entre discurso e prática.',
        'Riscos de conduta, conflito de interesses, fraude, assédio e retaliação.',
        'Código de conduta, políticas, comunicação e canais de orientação/denúncia.',
        'LGPD aplicada a atendimento, frequência, registros de colaboradores e compartilhamento de informações.',
        'Papel da liderança na modelagem da cultura e no tratamento de desvios.',
        'Plano de ação com prioridades, responsáveis e evidências de acompanhamento.',
    ]:
        add_bullet(doc, text)
    add_callout(doc, 'Saída prática.', 'Plano de ação de cultura e integridade, com iniciativas de curto prazo e pontos de monitoramento.', fill='EAF4EF', label_color=GREEN)

    add_heading(doc, '5. Metodologia e dinâmica')
    add_body(doc, 'A trilha combina exposição objetiva, discussão orientada e aplicação sobre situações próximas da realidade do grupo. A metodologia recomendada é:')
    for text in [
        '30% de fundamentos e referências para nivelamento.',
        '50% de casos, simulações, exercícios e construção dos instrumentos.',
        '20% de consolidação, compromissos e plano de ação.',
    ]:
        add_bullet(doc, text)
    add_heading(doc, 'Recursos didáticos e entregáveis', level=2)
    for text in [
        'Material digital de apoio para os participantes.',
        'Modelos editáveis de fluxo de atendimento, checklist de frequência, fluxo de controle do VT, matriz de cargos e plano de ação.',
        'Exercícios e estudos de caso contextualizados a partir das informações fornecidas pelo contratante.',
        'Registro de frequência da turma para acompanhamento do contratante.',
        'Síntese final dos pontos de atenção e das prioridades de aplicação, sem substituir auditoria ou parecer jurídico.',
    ]:
        add_bullet(doc, text)

    add_heading(doc, '6. Cronograma recomendado', level=1)
    table = doc.add_table(rows=1, cols=4)
    set_table_widths(table, [1500, 2450, 2450, 2960])
    for i, h in enumerate(['Encontro', 'Carga', 'Conteúdo', 'Atividade de aplicação']):
        set_cell_shading(table.cell(0, i), NAVY)
        set_cell_text(table.cell(0, i), h, bold=True, color=WHITE, size=9.1)
    schedule = [
        ('Bloco 1', '4h', 'Curso 1 - Atendimento', 'Simulações e fluxo de atendimento'),
        ('Bloco 2', '6h', 'Curso 2 - Frequência e VT', 'Checklist e fluxo de controle do VT'),
        ('Bloco 3', '4h', 'Curso 3 - Cargos e carreira I', 'Levantamento de atividades e níveis'),
        ('Bloco 4', '4h', 'Curso 3 - Cargos e carreira II', 'Matriz de cargos e critérios de evolução'),
        ('Bloco 5', '6h', 'Curso 4 - Compliance e cultura', 'Plano de ação de integridade e cultura'),
    ]
    for row in schedule:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            set_cell_text(cells[i], value, size=9.2, align=WD_ALIGN_PARAGRAPH.CENTER if i in (0, 1) else WD_ALIGN_PARAGRAPH.LEFT)
    for row in table.rows:
        for cell in row.cells:
            set_cell_border(cell, top={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, bottom={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, left={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, right={'val': 'single', 'sz': '4', 'color': 'D0D5DD'})
    add_body(doc, 'Formato recomendado: cinco blocos presenciais, preservando a carga de cada curso. Alternativa telepresencial: seis encontros de quatro horas, com o Curso 3 distribuído em dois encontros e atividades entre as sessões. Datas, horários e local serão definidos em comum acordo.', color=MID_GRAY, italic=True)

    add_page_break(doc)
    add_heading(doc, '7. Indicadores sugeridos de acompanhamento', level=1)
    add_body(doc, 'Os indicadores abaixo são sugestões para o contratante acompanhar a aplicação. Eles não representam garantia de resultado nem substituem a definição de metas internas.')
    table = doc.add_table(rows=1, cols=3)
    set_table_widths(table, [2900, 3400, 3060])
    for i, h in enumerate(['Dimensão', 'Indicador', 'Evidência possível']):
        set_cell_shading(table.cell(0, i), LIGHT_BLUE)
        set_cell_text(table.cell(0, i), h, bold=True, color=NAVY, size=9.2)
    indicators = [
        ('Atendimento', 'Tempo e qualidade do retorno', 'Amostra de registros e avaliação de satisfação'),
        ('Rotinas', 'Completude de registros de frequência e VT', 'Checklist e conferência periódica'),
        ('Carreira', 'Clareza de critérios e conversas de desenvolvimento', 'Matriz validada e planos individuais'),
        ('Integridade', 'Conhecimento de políticas e uso de canais', 'Questionário, registros de orientação e plano de ação'),
    ]
    for row in indicators:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            set_cell_text(cells[i], value, size=9.1)
    for row in table.rows:
        for cell in row.cells:
            set_cell_border(cell, top={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, bottom={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, left={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, right={'val': 'single', 'sz': '4', 'color': 'D0D5DD'})

    add_heading(doc, '8. Investimento e condições comerciais')
    add_callout(doc, 'Investimento sugerido.', 'R$ 27.000,00 (vinte e sete mil reais) pela trilha completa de 24 horas para a turma fechada de 15 participantes. O modelo é por grupo, não por inscrição individual.', fill='EAF4EF', label_color=GREEN)
    table = doc.add_table(rows=0, cols=2)
    set_table_widths(table, [3000, 6360])
    commercial = [
        ('Inclui', 'Reunião de alinhamento de até 60 minutos; preparação e customização leve; 24 horas de facilitação; materiais digitais; modelos editáveis; registro de frequência; síntese de aplicação.'),
        ('Não inclui', 'Locação de espaço, coffee break, deslocamento, hospedagem ou outras despesas logísticas fora da estrutura disponibilizada pelo contratante, quando aplicáveis.'),
        ('Pagamento - cliente privado', 'Duas parcelas de R$ 13.500,00: 50% na contratação e 50% até cinco dias úteis antes do primeiro encontro.'),
        ('Pagamento - órgão público', 'Via empenho, observando o fluxo de contratação e pagamento do órgão.'),
        ('Validade', '30 dias corridos a partir da emissão desta proposta.'),
        ('Agenda', 'Sujeita à disponibilidade de agenda e confirmação formal do contratante.'),
    ]
    for i, (label, value) in enumerate(commercial):
        cells = table.add_row().cells
        set_cell_shading(cells[0], LIGHT_BLUE)
        set_cell_text(cells[0], label, bold=True, color=NAVY, size=9.2)
        set_cell_text(cells[1], value, size=9.4)
    for row in table.rows:
        for cell in row.cells:
            set_cell_border(cell, top={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, bottom={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, left={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, right={'val': 'single', 'sz': '4', 'color': 'D0D5DD'})
    add_body(doc, 'Critério de composição: valor sugerido por proporcionalidade ao preço-base de turma fechada in company previsto na base do RHub e na ficha sintética de referência do projeto. A contratação avulsa pode ser organizada conforme a carga de cada curso, com referência de R$ 1.125,00 por hora de grupo: Curso 1, R$ 4.500,00; Curso 2, R$ 6.750,00; Curso 3, R$ 9.000,00; Curso 4, R$ 6.750,00. A confirmação final deve ocorrer no cadastro da venda e na configuração do emissor.', color=MID_GRAY, italic=True, after=0)

    add_heading(doc, '9. Premissas e limites', level=1)
    for text in [
        'A proposta é uma capacitação aplicada; não é auditoria jurídica, implantação de sistema de ponto, consultoria trabalhista ou reestruturação salarial completa.',
        'A organização deverá disponibilizar, antes do alinhamento, exemplos de rotinas, formulários e situações que deseja trabalhar, sem compartilhar dados pessoais desnecessários.',
        'O tratamento de dados de participantes deve observar finalidade, necessidade, segurança e acesso restrito, conforme a LGPD e orientações da ANPD.',
        'A CBO será usada como referência de nomenclatura e descrição ocupacional; ela não substitui a arquitetura de cargos e os critérios internos da organização.',
        'Regras específicas de jornada, ponto, negociação coletiva e obrigações setoriais deverão ser validadas pelo responsável jurídico ou trabalhista do contratante.',
        'Datas, local, responsável, dados cadastrais e modalidade final serão registrados no RHub na etapa de formalização da venda.',
    ]:
        add_bullet(doc, text)

    add_page_break(doc)
    add_heading(doc, '10. Referências técnicas consultadas')
    add_body(doc, 'As referências abaixo orientaram o desenho dos conteúdos. A trilha não reproduz normas nem substitui a leitura da legislação e dos documentos oficiais aplicáveis ao contratante.')
    sources = [
        ('ISO 10002:2018 - Customer satisfaction - Guidelines for complaints handling in organizations', 'https://www.iso.org/cms/%20render/live/en/sites/isoorg/contents/data/standard/07/15/71580.html'),
        ('Decreto nº 11.034/2022 - Diretrizes e normas para o Serviço de Atendimento ao Consumidor', 'https://presidencia.gov.br/ccivil_03/_ato2019-2022/2022/decreto/d11034.htm'),
        ('MTE - Registro Eletrônico de Ponto (REP) e Portaria nº 671/2021', 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/rep'),
        ('MTE - Informações gerais sobre a Classificação Brasileira de Ocupações (CBO)', 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/cbo/informacoes-gerais'),
        ('Lei nº 13.709/2018 - Lei Geral de Proteção de Dados Pessoais (texto compilado)', 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm'),
        ('ANPD - Guia de Segurança da Informação para Agentes de Tratamento de Pequeno Porte', 'https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte'),
        ('Decreto nº 11.129/2022 - Programa de integridade e cultura de integridade', 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/decreto/d11129.htm'),
        ('CGU - Pacto Brasil pela Integridade Empresarial', 'https://www.gov.br/cgu/pt-br/assuntos/integridade-privada/pacto-brasil'),
    ]
    for title, url in sources:
        p = doc.add_paragraph()
        style_paragraph(p, after=4, line=1.05)
        r = p.add_run(title + ' - ')
        set_run_font(r, size=9.3, color=INK)
        add_hyperlink(p, url, url)
    add_body(doc, 'Acesso às fontes: 20/08/2026.', color=MID_GRAY, italic=True, after=8)

    add_heading(doc, '11. Alinhamento com a base de dados do RHub', level=1)
    add_body(doc, 'Para cadastrar e gerar a proposta no modelo comercial já implementado, a oportunidade deve ser configurada como uma oferta de treinamento in company, com quatro itens de curso, preço por grupo e uma entrega associada. A proposta exibe a quantidade de participantes, mas não a lista nominal.')
    table = doc.add_table(rows=0, cols=2)
    set_table_widths(table, [3000, 6360])
    mapping = [
        ('Tipo de oferta', 'in_company'),
        ('Modelo de preço', 'por_grupo'),
        ('Quantidade', '1 grupo fechado com 4 cursos'),
        ('Carga total', '24 horas: 4h + 6h + 8h + 6h'),
        ('Participantes', '15 pessoas; nomes ficam no cadastro operacional e não no documento comercial'),
        ('Entrega', 'Modalidade, datas e local a confirmar no cadastro da entrega'),
        ('Valor do pacote', 'R$ 27.000,00; total derivado pela soma dos itens da venda'),
        ('Status inicial', 'Proposta'),
        ('Validade padrão', '30 dias corridos, editável na geração'),
    ]
    for label, value in mapping:
        cells = table.add_row().cells
        set_cell_shading(cells[0], LIGHT_BLUE)
        set_cell_text(cells[0], label, bold=True, color=NAVY, size=9.2)
        set_cell_text(cells[1], value, size=9.3)
    for row in table.rows:
        for cell in row.cells:
            set_cell_border(cell, top={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, bottom={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, left={'val': 'single', 'sz': '4', 'color': 'D0D5DD'}, right={'val': 'single', 'sz': '4', 'color': 'D0D5DD'})

    add_heading(doc, '12. Aprovação', level=1)
    add_body(doc, 'A aprovação desta proposta autoriza o avanço para o alinhamento de conteúdo, datas, local, dados cadastrais e formalização comercial.')
    add_body(doc, '\nContratante: ________________________________________________________________', after=12)
    add_body(doc, 'Responsável: _________________________________________________________________', after=12)
    add_body(doc, 'Data: ____ / ____ / ________', after=12)
    add_body(doc, '\nRH Cursos: ___________________________________________________________________', after=0)

    doc.core_properties.title = 'Proposta Comercial - Trilha de 4 Cursos de Atendimento, Operação e Cultura'
    doc.core_properties.subject = 'Trilha In Company para turma de 15 participantes'
    doc.core_properties.author = 'RH Cursos'
    doc.core_properties.keywords = 'proposta comercial, treinamento, atendimento, frequência, vale-transporte, VT, cargos, carreira, compliance, cultura'
    OUT.mkdir(parents=True, exist_ok=True)
    doc.save(DOCX_PATH)
    print(DOCX_PATH)


if __name__ == '__main__':
    add_document()
