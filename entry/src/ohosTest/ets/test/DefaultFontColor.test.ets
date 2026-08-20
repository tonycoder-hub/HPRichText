import { describe, it, expect } from '@ohos/hypium'
import { hasExplicitFontColor, HTMLParser, resolveBaseFontColor } from '@ohasasugar/hp-richtext'
import type { NodeInfo } from '@ohasasugar/hp-richtext'

function findElements(nodes: NodeInfo[] | undefined, tag: string, acc: NodeInfo[] = []): NodeInfo[] {
  if (!nodes?.length) {
    return acc;
  }
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.node === 'element' && node.tag === tag) {
      acc.push(node);
    }
    findElements(node.nodes, tag, acc);
  }
  return acc;
}

export default function defaultFontColorTest() {
  describe('DefaultFontColorTheme', () => {
    it('unset_color_resolves_to_system_font_primary', 0, () => {
      const systemColor = $r('sys.color.font_primary');
      expect(hasExplicitFontColor(undefined)).assertFalse();
      expect(hasExplicitFontColor('#000000')).assertTrue();
      expect(resolveBaseFontColor(undefined, systemColor)).assertEqual(systemColor);
      expect(resolveBaseFontColor('#fe89c7', systemColor)).assertEqual('#fe89c7');
    })

    it('htmlParser_does_not_hardcode_black_when_color_unset', 0, () => {
      const parser = new HTMLParser({
        content: '<p>未设置颜色</p>'
      });
      const pNode = findElements(parser.html2json().nodes, 'p')[0];
      expect(pNode?.artUIStyleObject?.fontColor === '#000000').assertFalse();
    })

    it('explicit_baseFontColor_and_inline_color_are_kept', 0, () => {
      const parser = new HTMLParser({
        content: '<p style="color:red">红</p><p>基准</p>',
        baseFontColor: '#ecd88d'
      });
      const pNodes = findElements(parser.html2json().nodes, 'p');
      expect(pNodes[0]?.artUIStyleObject?.fontColor).assertEqual('#ffff0000');
      expect(pNodes[1]?.artUIStyleObject?.fontColor).assertEqual('#ecd88d');
    })
  })
}
