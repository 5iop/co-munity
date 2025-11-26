import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import yaml from 'js-yaml'
import { Country, City } from 'country-state-city'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// 读取 YAML 配置
const configPath = join(__dirname, '../../config/countries.yaml')
let enabledCountries: string[] = []

try {
  const fileContent = readFileSync(configPath, 'utf8')
  const config: any = yaml.load(fileContent)
  enabledCountries = config.enabled_countries || []
} catch (error) {
  console.error('Failed to load countries config:', error)
  enabledCountries = []
}

export default defineEventHandler((event) => {
  const url = new URL(event.node.req.url!, `http://${event.node.req.headers.host}`)
  const countryName = url.searchParams.get('country')

  // 如果请求特定国家的城市
  if (countryName) {
    const country = Country.getAllCountries().find(c => c.name === countryName)
    if (!country) {
      return {
        success: false,
        message: 'Country not found'
      }
    }

    const cities = City.getCitiesOfCountry(country.isoCode)
    return {
      success: true,
      data: cities?.map(city => ({
        name: city.name,
        stateCode: city.stateCode
      })) || []
    }
  }

  // 返回所有启用的国家
  const allCountries = Country.getAllCountries()
  const filteredCountries = allCountries
    .filter(country => enabledCountries.includes(country.name))
    .map(country => ({
      name: country.name,
      isoCode: country.isoCode,
      flag: country.flag
    }))

  return {
    success: true,
    data: filteredCountries
  }
})
