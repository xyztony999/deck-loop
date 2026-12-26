/**
 * 读取 api-src/pages.yaml（分页、分组、期望计数）并做基础形状校验。
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'
import { PATHS, readText, relRepo } from './repo.mjs'

let cached = null

export function loadPagesConfig() {
  if (cached) return cached
  const file = path.join(PATHS.apiSrc, 'pages.yaml')
  if (!existsSync(file)) {
    throw new Error(`缺少注释层文件：${relRepo(file)}`)
  }
  const parsed = YAML.parse(readText(file))
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('api-src/pages.yaml 解析结果为空或格式错误')
  }
  cached = parsed
  return parsed
}

export function loadYamlFile(name) {
  const file = path.join(PATHS.apiSrc, name)
  if (!existsSync(file)) {
    throw new Error(`缺少注释层文件：${relRepo(file)}`)
  }
  const parsed = YAML.parse(readText(file))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`api-src/${name} 必须是以键为条目的对象`)
  }
  return parsed
}
