const frontHead = 'M100 0 C145 0 176 34 178 98 C179 156 160 206 130 234 C113 248 87 248 70 234 C40 206 21 156 22 98 C24 34 55 0 100 0Z'
const sideHead =
  'M70 28 C95 3 130 6 144 38 C151 56 153 72 148 86 C146 96 150 103 157 113 L175 137 C178 146 169 151 157 151 C161 155 169 158 167 164 C165 168 161 169 157 170 C163 173 167 178 164 184 C161 190 153 190 153 195 C157 203 158 215 148 225 C134 237 108 227 88 207 L92 290 L6 290 C20 230 24 190 22 140 C18 90 36 45 70 28Z'

function eye(b, x, { iris, lid, flip = 1 }) {
  b.at(x, 112, { flip }, () => {
    const almond = 'M-24 3 Q-4 -17 24 -2 Q4 13 -24 3Z'
    b.fill(almond, '#f4efe6')
    b.within(almond, () => {
      b.oval(1, -2, 10.5, 11, iris)
      b.oval(1, -2, 5, 5.5, '#120d0d')
      b.oval(4.5, -6, 2.4, 2.4, '#ffffff')
    })
    b.stroke('M-25 3 Q-4 -18 25 -2', '#1a1112', 4.5)
    b.stroke('M-22 -8 Q-2 -25 26 -11', lid, 5)
    b.stroke('M-20 7 Q4 16 23 0', '#00000040', 2)
  })
}

export function frontFace(b, { x, y, size, turn = 0, flip = 1, skin: [light, base, dark], brow = '#22161a', iris = '#5a3a22', lips = ['#a3423f', '#c4605a'], lid = '#00000038' }) {
  b.at(x, y, { size, turn, flip }, () => {
    b.fill('M60 200 L56 330 L150 330 L142 200Z', dark)
    for (const side of [18, 182]) b.oval(side, 122, 12, 25, dark)
    b.fill(frontHead, base)
    b.within(frontHead, () => {
      b.fill('M178 60 C150 90 150 150 128 190 C120 220 105 240 100 250 L190 250 L190 40Z', dark)
      b.fill('M36 70 C50 30 85 20 104 26 C92 50 60 60 48 100 C40 100 34 90 36 70Z', light)
      b.fill('M40 142 C52 134 72 140 78 156 C66 172 48 168 40 142Z', light)
      b.fill('M22 160 C50 200 70 226 100 236 L60 250 L20 220Z', '#0000001f')
      b.fill('M34 92 Q62 82 86 100 Q78 128 60 128 Q40 124 34 92Z', '#00000024')
      b.fill('M114 100 Q142 82 168 92 Q160 126 140 128 Q122 126 114 100Z', '#00000024')
    })
    b.fill('M92 96 C90 130 82 150 82 160 C88 172 112 172 118 160 C116 146 108 130 108 96Z', light)
    b.fill('M108 96 C108 130 118 150 119 160 C116 170 108 172 101 171 C104 140 102 120 108 96Z', dark)
    b.stroke('M83 163 Q90 170 96 166 M105 166 Q112 170 118 162', '#3a1d1a99', 4)
    eye(b, 62, { iris, lid, flip: -1 })
    eye(b, 138, { iris, lid })
    b.fill('M34 90 Q56 72 88 86 Q60 80 36 95Z M112 86 Q144 72 166 90 Q142 80 112 91Z', brow)
    b.fill('M70 197 Q88 185 100 190 Q112 185 130 197 Q114 200 100 199 Q86 200 70 197Z', lips[0])
    b.fill('M70 197 Q100 203 130 197 Q116 217 100 217 Q84 217 70 197Z', lips[1])
    b.stroke('M69 197 Q100 203 131 197', '#3a151899', 3)
    b.stroke('M86 226 Q100 231 114 226', '#00000030', 4)
  })
}

export function sideFace(b, { x, y, size, turn = 0, flip = 1, skin: [light, base, dark], brow = '#1d1418', lips = '#a3423f', iris = '#3a2418', closed = false, laughing = false }) {
  b.at(x, y, { size, turn, flip }, () => {
    b.fill(sideHead, base)
    b.within(sideHead, () => {
      b.fill('M0 120 C50 130 70 190 110 214 C130 228 140 232 150 230 L100 300 L0 300Z', dark)
      b.fill('M104 30 C130 34 142 56 142 76 C124 72 108 60 104 30Z', light)
      b.fill('M148 104 L172 136 C168 144 160 144 156 142 C156 128 150 118 146 108Z', light)
      b.fill('M96 132 C112 124 134 134 136 150 C124 166 100 162 96 132Z', light)
    })
    b.oval(62, 132, 14, 25, dark, -0.15)
    b.oval(64, 132, 8, 17, base, -0.15)
    b.stroke('M108 82 Q130 70 148 82', brow, 7)
    if (closed || laughing) b.stroke('M116 106 Q130 115 146 104 M118 108 L112 114 M124 111 L120 118', '#1a1112', 4)
    else {
      b.fill('M114 104 Q130 90 146 100 Q138 110 114 104Z', '#f4efe6')
      b.oval(138, 101, 5.5, 7, iris)
      b.stroke('M112 104 Q130 88 147 100', '#1a1112', 4.5)
    }
    b.stroke('M150 142 Q146 150 156 151', '#00000055', 3.5)
    if (laughing) {
      b.fill('M166 154 C150 148 126 158 118 172 C130 196 152 200 166 190Z', '#2a1020')
      b.fill('M165 156 C150 151 132 158 124 168 C140 168 152 166 166 166Z', '#f7f4ee')
      b.oval(146, 186, 13, 6, '#b8485c', -0.2)
    } else b.fill('M166 162 Q152 158 138 170 Q152 172 157 170 Q164 176 163 184 Q148 184 138 170Z', lips)
  })
}
