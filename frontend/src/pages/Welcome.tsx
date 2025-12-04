import React from 'react'
import { Link } from 'react-router-dom'
import { Car, Shield, CreditCard, Headphones } from 'lucide-react'

const Welcome: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 mb-6">
              Welcome to{' '}
              <span className="text-blue-600">BCS Car Rental</span>
            </h1>
            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
              Streamlined onboarding for car rental clients. Capture photos, 
              process payments, and manage rentals with ease. Our comprehensive 
              system ensures you have all the documentation you need to protect 
              your business.
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="flex items-center space-x-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="p-3 bg-blue-100 rounded-full">
                  <Car className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold">Complete Photo Documentation</h3>
                  <p className="text-sm text-gray-600">Minimum 10 photos required</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="p-3 bg-green-100 rounded-full">
                  <Shield className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <h3 className="font-semibold">Secure Payments</h3>
                  <p className="text-sm text-gray-600">$300 deposit processing</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="p-3 bg-purple-100 rounded-full">
                  <CreditCard className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <h3 className="font-semibold">Card Storage</h3>
                  <p className="text-sm text-gray-600">Future charges enabled</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-4 p-4 bg-white rounded-lg shadow-sm">
                <div className="p-3 bg-orange-100 rounded-full">
                  <Headphones className="h-6 w-6 text-orange-600" />
                </div>
                <div>
                  <h3 className="font-semibold">24/7 Support</h3>
                  <p className="text-sm text-gray-600">Breakdown & accident assistance</p>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                to="/auth/register"
                className="btn-primary text-center py-3 px-6 rounded-lg font-semibold"
              >
                Get Started
              </Link>
              <Link
                to="/auth/login"
                className="btn-outline text-center py-3 px-6 rounded-lg font-semibold"
              >
                Sign In
              </Link>
            </div>
          </div>
          
          <div className="relative">
            <div className="bg-white rounded-2xl shadow-xl p-8">
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    Quick Stats
                  </h2>
                  <p className="text-gray-600">
                    Why choose our onboarding system?
                  </p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">10+</div>
                    <div className="text-sm text-gray-600">Photos Required</div>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">$300</div>
                    <div className="text-sm text-gray-600">Deposit</div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">OCR</div>
                    <div className="text-sm text-gray-600">Mileage Extraction</div>
                  </div>
                  <div className="text-center p-4 bg-orange-50 rounded-lg">
                    <div className="text-2xl font-bold text-orange-600">24/7</div>
                    <div className="text-sm text-gray-600">Support</div>
                  </div>
                </div>
                
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold mb-2">Perfect for:</h3>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• Car rental businesses</li>
                    <li>• Fleet management</li>
                    <li>• Vehicle leasing companies</li>
                    <li>• Ride-sharing platforms</li>
                  </ul>
                </div>
              </div>
            </div>
            
            <div className="absolute -top-4 -right-4 w-24 h-24 bg-blue-200 rounded-full opacity-50"></div>
            <div className="absolute -bottom-4 -left-4 w-32 h-32 bg-purple-200 rounded-full opacity-50"></div>
          </div>
        </div>
        
        <div className="mt-16 text-center">
          <p className="text-gray-500">
            Ready to streamline your car rental onboarding?{' '}
            <Link to="/auth/register" className="text-blue-600 hover:underline font-semibold">
              Create your account today
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Welcome
