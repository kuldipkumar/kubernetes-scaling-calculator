import React, { useState } from 'react';

const EnterpriseKubernetesCalculator = () => {
  const [activeTab, setActiveTab] = useState('scale-out');
  
  // Scale Out state
  const [scaleOutInputs, setScaleOutInputs] = useState({
    vcpu: 8,
    ram: 16,
    responseTime: 200,
    dbPool: 100,
    numNodes: 3,
    loadBalancerEfficiency: 95,
    safetyMargin: 20
  });
  
  // Infrastructure Planning state
  const [infrastructureInputs, setInfrastructureInputs] = useState({
    targetTps: 5000,
    targetUsers: 10000,
    targetResponseTime: 200,
    nodeVCpu: 8,
    nodeRam: 16,
    nodeDbPool: 100
  });
  
  const [scaleOutResults, setScaleOutResults] = useState(null);
  const [infrastructureResults, setInfrastructureResults] = useState(null);

  const calculateScaleOut = () => {
    const {
      vcpu,
      ram: ramPerNode,
      responseTime: responseTimeMs,
      dbPool: dbPoolPerNode,
      numNodes,
      loadBalancerEfficiency,
      safetyMargin
    } = scaleOutInputs;
    
    // Calculate single node capacity
    const memoryPerRequestMB = 4;
    const availableRamGB = ramPerNode * 0.75;
    const cpuRequestsPerSecondPerCore = 100;
    const responseTimeSeconds = responseTimeMs / 1000;
    
    const cpuTpsLimit = vcpu * cpuRequestsPerSecondPerCore;
    const memoryLimitUsers = Math.floor((availableRamGB * 1024) / memoryPerRequestMB);
    const dbTpsLimit = Math.floor(dbPoolPerNode / responseTimeSeconds);
    const memoryTpsLimit = Math.floor(memoryLimitUsers / responseTimeSeconds);
    
    const nodeTps = Math.min(cpuTpsLimit, dbTpsLimit, memoryTpsLimit);
    const nodeUsers = Math.min(memoryLimitUsers, Math.floor(nodeTps * responseTimeSeconds));
    
    // Calculate cluster capacity
    const rawClusterTps = nodeTps * numNodes;
    const rawClusterUsers = nodeUsers * numNodes;
    
    // Apply load balancer efficiency and safety margin
    const lbEff = loadBalancerEfficiency / 100;
    const safety = safetyMargin / 100;
    const effectiveClusterTps = Math.floor(rawClusterTps * lbEff * (1 - safety));
    const effectiveClusterUsers = Math.floor(rawClusterUsers * lbEff * (1 - safety));
    
    // Determine bottleneck
    let bottleneck = '';
    if (nodeTps === dbTpsLimit) {
      bottleneck = `Database Connection Pool`;
    } else if (nodeTps === cpuTpsLimit) {
      bottleneck = `CPU Processing Capacity`;
    } else {
      bottleneck = `Memory Allocation`;
    }
    
    setScaleOutResults({
      clusterTps: effectiveClusterTps,
      clusterUsers: effectiveClusterUsers,
      nodeTps,
      nodeUsers,
      totalVCpu: vcpu * numNodes,
      totalRam: ramPerNode * numNodes,
      bottleneck,
      efficiency: Math.round((effectiveClusterTps / rawClusterTps) * 100)
    });
  };

  const calculateInfrastructure = () => {
    const {
      targetTps,
      targetUsers,
      targetResponseTime: responseTimeMs,
      nodeVCpu,
      nodeRam: nodeRamGB,
      nodeDbPool
    } = infrastructureInputs;
    
    // Calculate single node capacity
    const memoryPerRequestMB = 4;
    const availableRamGB = nodeRamGB * 0.75;
    const cpuRequestsPerSecondPerCore = 100;
    const responseTimeSeconds = responseTimeMs / 1000;
    
    const nodeCpuTps = nodeVCpu * cpuRequestsPerSecondPerCore;
    const nodeMemoryUsers = Math.floor((availableRamGB * 1024) / memoryPerRequestMB);
    const nodeDbTps = Math.floor(nodeDbPool / responseTimeSeconds);
    const nodeMemoryTps = Math.floor(nodeMemoryUsers / responseTimeSeconds);
    
    const nodeTps = Math.min(nodeCpuTps, nodeDbTps, nodeMemoryTps);
    const nodeUsers = Math.min(nodeMemoryUsers, Math.floor(nodeTps * responseTimeSeconds));
    
    // Calculate required nodes (with 20% safety margin)
    const safetyFactor = 1.2;
    const nodesForTps = Math.ceil((targetTps * safetyFactor) / nodeTps);
    const nodesForUsers = Math.ceil((targetUsers * safetyFactor) / nodeUsers);
    const requiredNodes = Math.max(nodesForTps, nodesForUsers);
    
    // Calculate total resources
    const totalVCpu = requiredNodes * nodeVCpu;
    const totalRam = requiredNodes * nodeRamGB;
    const totalDbConnections = requiredNodes * nodeDbPool;
    
    // Determine limiting factor
    let limitingFactor = '';
    if (nodesForTps > nodesForUsers) {
      if (nodeTps === nodeDbTps) {
        limitingFactor = 'Database';
      } else if (nodeTps === nodeCpuTps) {
        limitingFactor = 'CPU';
      } else {
        limitingFactor = 'Memory';
      }
    } else {
      limitingFactor = 'Memory';
    }
    
    // Generate recommendation
    const actualTps = requiredNodes * nodeTps;
    const actualUsers = requiredNodes * nodeUsers;
    const overProvisionPercent = Math.round(((actualTps/targetTps - 1) * 100));
    
    setInfrastructureResults({
      requiredNodes,
      totalVCpu,
      totalRam,
      totalDbConnections,
      limitingFactor,
      actualTps,
      actualUsers,
      overProvisionPercent,
      costEstimate: Math.round(totalVCpu * 50 + totalRam * 25) // Rough AWS pricing
    });
  };

  const InputField = ({ label, value, onChange, min = 1, max = 1000000, step = 1, unit = '', description = '' }) => (
    <div className="mb-6">
      <label className="block text-sm font-semibold text-gray-900 mb-2 tracking-wide">
        {label} {unit && <span className="text-gray-600 font-normal">({unit})</span>}
      </label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value) || 0)}
        min={min}
        max={max}
        step={step}
        className="w-full px-4 py-3.5 border border-gray-300 rounded-lg text-base bg-white focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-transparent transition-all duration-200 shadow-sm hover:shadow-md"
      />
      {description && <p className="text-xs text-gray-500 mt-1">{description}</p>}
    </div>
  );

  const MetricCard = ({ icon, title, value, unit, subtext = '', trend = '', isPrimary = false }) => (
    <div className={`${isPrimary ? 'bg-gradient-to-br from-red-600 to-red-700 text-white' : 'bg-white border border-gray-200'} rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center mb-2">
            <span className="text-2xl mr-3">{icon}</span>
            <h3 className={`text-sm font-semibold ${isPrimary ? 'text-red-100' : 'text-gray-600'} uppercase tracking-wide`}>
              {title}
            </h3>
          </div>
          <div className={`text-3xl font-bold ${isPrimary ? 'text-white' : 'text-gray-900'} mb-1`}>
            {typeof value === 'number' ? value.toLocaleString() : value}
          </div>
          <div className={`text-sm ${isPrimary ? 'text-red-100' : 'text-gray-500'} font-medium`}>
            {unit}
          </div>
          {subtext && (
            <div className={`text-xs ${isPrimary ? 'text-red-200' : 'text-gray-400'} mt-2`}>
              {subtext}
            </div>
          )}
        </div>
        {trend && (
          <div className="text-right">
            <div className={`text-xs ${isPrimary ? 'text-red-200' : 'text-gray-500'} mb-1`}>Efficiency</div>
            <div className={`text-lg font-bold ${isPrimary ? 'text-white' : 'text-gray-900'}`}>{trend}</div>
          </div>
        )}
      </div>
    </div>
  );

  const InfoPanel = ({ title, children, type = 'info' }) => {
    const styles = {
      info: 'bg-blue-50 border-blue-200 text-blue-800',
      warning: 'bg-amber-50 border-amber-200 text-amber-800',
      success: 'bg-green-50 border-green-200 text-green-800',
      error: 'bg-red-50 border-red-200 text-red-800'
    };
    
    return (
      <div className={`${styles[type]} border rounded-xl p-6 mb-6`}>
        <h4 className="font-bold text-lg mb-3">{title}</h4>
        {children}
      </div>
    );
  };

  const ResourceGrid = ({ resources }) => (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {resources.map((resource, index) => (
        <div key={index} className="bg-gray-50 rounded-lg p-4 text-center border">
          <div className="text-xs text-gray-600 mb-1 font-medium uppercase tracking-wide">{resource.label}</div>
          <div className="text-xl font-bold text-gray-900">{resource.value}</div>
          {resource.unit && <div className="text-xs text-gray-500">{resource.unit}</div>}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center mb-2">
                <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center mr-3">
                  <span className="text-white font-bold">K8s</span>
                </div>
                <h1 className="text-3xl font-bold text-gray-900">Kubernetes Capacity Planner</h1>
              </div>
              <p className="text-gray-600 text-lg">Enterprise-grade scaling analysis for containerized applications</p>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500 mb-1">Environment</div>
              <div className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                <span className="w-2 h-2 bg-green-400 rounded-full mr-2"></span>
                Production Ready
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Navigation Tabs */}
        <div className="bg-white rounded-xl shadow-sm border mb-8 overflow-hidden">
          <div className="flex">
            <button
              onClick={() => setActiveTab('scale-out')}
              className={`flex-1 px-8 py-6 text-center font-semibold transition-all duration-200 relative ${
                activeTab === 'scale-out'
                  ? 'text-red-600 bg-red-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center justify-center">
                <span className="text-2xl mr-3">📊</span>
                <div>
                  <div className="text-lg">Scale-Out Analysis</div>
                  <div className="text-sm opacity-75">Analyze existing infrastructure</div>
                </div>
              </div>
              {activeTab === 'scale-out' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-red-600"></div>
              )}
            </button>
            <button
              onClick={() => setActiveTab('scale-planning')}
              className={`flex-1 px-8 py-6 text-center font-semibold transition-all duration-200 relative ${
                activeTab === 'scale-planning'
                  ? 'text-red-600 bg-red-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center justify-center">
                <span className="text-2xl mr-3">🎯</span>
                <div>
                  <div className="text-lg">Capacity Planning</div>
                  <div className="text-sm opacity-75">Plan infrastructure requirements</div>
                </div>
              </div>
              {activeTab === 'scale-planning' && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-red-600"></div>
              )}
            </button>
          </div>
        </div>

        {/* Scale Out Tab */}
        {activeTab === 'scale-out' && (
          <div className="space-y-8">
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Configuration Panel */}
              <div className="lg:col-span-1 space-y-6">
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                    <span className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                      <span className="text-blue-600 text-sm font-bold">⚙️</span>
                    </span>
                    Node Configuration
                  </h3>
                  <div className="space-y-4">
                    <InputField
                      label="vCPU Cores"
                      value={scaleOutInputs.vcpu}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, vcpu: value}))}
                      max={128}
                      unit="cores"
                      description="Virtual CPU cores per node"
                    />
                    <InputField
                      label="Memory"
                      value={scaleOutInputs.ram}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, ram: value}))}
                      max={1024}
                      unit="GB"
                      description="RAM allocation per node"
                    />
                    <InputField
                      label="Response Time"
                      value={scaleOutInputs.responseTime}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, responseTime: value}))}
                      min={10}
                      max={5000}
                      unit="ms"
                      description="Average API response time"
                    />
                    <InputField
                      label="DB Pool Size"
                      value={scaleOutInputs.dbPool}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, dbPool: value}))}
                      min={5}
                      max={1000}
                      unit="connections"
                      description="Database connection pool per node"
                    />
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                    <span className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                      <span className="text-green-600 text-sm font-bold">🔄</span>
                    </span>
                    Scaling Parameters
                  </h3>
                  <div className="space-y-4">
                    <InputField
                      label="Cluster Nodes"
                      value={scaleOutInputs.numNodes}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, numNodes: value}))}
                      max={100}
                      unit="nodes"
                      description="Total number of Kubernetes nodes"
                    />
                    <InputField
                      label="Load Balancer Efficiency"
                      value={scaleOutInputs.loadBalancerEfficiency}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, loadBalancerEfficiency: value}))}
                      min={50}
                      max={100}
                      unit="%"
                      description="Traffic distribution efficiency"
                    />
                    <InputField
                      label="Safety Margin"
                      value={scaleOutInputs.safetyMargin}
                      onChange={(value) => setScaleOutInputs(prev => ({...prev, safetyMargin: value}))}
                      min={0}
                      max={50}
                      unit="%"
                      description="Reserve capacity for peak loads"
                    />
                  </div>
                </div>

                <button
                  onClick={calculateScaleOut}
                  className="w-full bg-red-600 hover:bg-red-700 text-white py-4 px-6 rounded-xl font-bold text-lg transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center justify-center"
                >
                  <span className="mr-2">🚀</span>
                  Analyze Capacity
                </button>
              </div>

              {/* Results Panel */}
              <div className="lg:col-span-2">
                {scaleOutResults ? (
                  <div className="space-y-6">
                    {/* Key Metrics */}
                    <div className="grid md:grid-cols-2 gap-6">
                      <MetricCard
                        icon="⚡"
                        title="Total Throughput"
                        value={scaleOutResults.clusterTps}
                        unit="Transactions per Second"
                        trend={`${scaleOutResults.efficiency}%`}
                        isPrimary={true}
                      />
                      <MetricCard
                        icon="👥"
                        title="Concurrent Capacity"
                        value={scaleOutResults.clusterUsers}
                        unit="Simultaneous Users"
                        subtext={`${Math.round(scaleOutResults.clusterUsers / scaleOutResults.clusterTps)} users per TPS`}
                      />
                    </div>

                    {/* Resource Breakdown */}
                    <InfoPanel title="📋 Resource Allocation" type="info">
                      <ResourceGrid resources={[
                        { label: 'TPS per Node', value: scaleOutResults.nodeTps.toLocaleString() },
                        { label: 'Users per Node', value: scaleOutResults.nodeUsers.toLocaleString() },
                        { label: 'Total vCPUs', value: scaleOutResults.totalVCpu },
                        { label: 'Total RAM', value: `${scaleOutResults.totalRam} GB` }
                      ]} />
                    </InfoPanel>

                    {/* Bottleneck Analysis */}
                    <InfoPanel title="🎯 Performance Analysis" type="warning">
                      <div className="space-y-3">
                        <p><strong>Primary Constraint:</strong> {scaleOutResults.bottleneck}</p>
                        <p><strong>System Efficiency:</strong> {scaleOutResults.efficiency}% of theoretical maximum</p>
                        <p><strong>Recommendation:</strong> {
                          scaleOutResults.bottleneck === 'Database Connection Pool' 
                            ? 'Consider increasing database connection pool size or implementing connection pooling strategies.'
                            : scaleOutResults.bottleneck === 'CPU Processing Capacity'
                            ? 'Consider upgrading to higher vCPU instances or adding more nodes.'
                            : 'Consider increasing memory allocation per node or optimizing application memory usage.'
                        }</p>
                      </div>
                    </InfoPanel>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
                    <div className="text-6xl mb-4">📊</div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">Ready for Analysis</h3>
                    <p className="text-gray-600">Configure your infrastructure parameters and click "Analyze Capacity" to see detailed scaling metrics.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Infrastructure Planning Tab */}
        {activeTab === 'scale-planning' && (
          <div className="space-y-8">
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Requirements Panel */}
              <div className="lg:col-span-1 space-y-6">
                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                    <span className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                      <span className="text-purple-600 text-sm font-bold">🎯</span>
                    </span>
                    Target Requirements
                  </h3>
                  <div className="space-y-4">
                    <InputField
                      label="Target TPS"
                      value={infrastructureInputs.targetTps}
                      onChange={(value) => setInfrastructureInputs(prev => ({...prev, targetTps: value}))}
                      min={100}
                      max={100000}
                      unit="req/sec"
                      description="Required transactions per second"
                    />
                    <InputField
                      label="Concurrent Users"
                      value={infrastructureInputs.targetUsers}
                      onChange={(value) => setInfrastructureInputs(prev => ({...prev, targetUsers: value}))}
                      min={100}
                      max={1000000}
                      unit="users"
                      description="Peak simultaneous users"
                    />
                    <InputField
                      label="Response SLA"
                      value={infrastructureInputs.targetResponseTime}
                      onChange={(value) => setInfrastructureInputs(prev => ({...prev, targetResponseTime: value}))}
                      min={10}
                      max={5000}
                      unit="ms"
                      description="Maximum acceptable response time"
                    />
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                    <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center mr-3">
                      <span className="text-orange-600 text-sm font-bold">🖥️</span>
                    </span>
                    Node Template
                  </h3>
                  <div className="space-y-4">
                    <InputField
                      label="vCPU per Node"
                      value={infrastructureInputs.nodeVCpu}
                      onChange={(value) => setInfrastructureInputs(prev => ({...prev, nodeVCpu: value}))}
                      max={128}
                      unit="cores"
                      description="Standard node CPU allocation"
                    />
                    <InputField
                      label="RAM per Node"
                      value={infrastructureInputs.nodeRam}
                      onChange={(value) => setInfrastructureInputs(prev => ({...prev, nodeRam: value}))}
                      max={1024}
                      unit="GB"
                      description="Standard node memory allocation"
                    />
                    <InputField
                      label="DB Pool per Node"
                      value={infrastructureInputs.nodeDbPool}
                      onChange={(value) => setInfrastructureInputs(prev => ({...prev, nodeDbPool: value}))}
                      min={5}
                      max={1000}
                      unit="connections"
                      description="Database connections per node"
                    />
                  </div>
                </div>

                <button
                  onClick={calculateInfrastructure}
                  className="w-full bg-red-600 hover:bg-red-700 text-white py-4 px-6 rounded-xl font-bold text-lg transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 flex items-center justify-center"
                >
                  <span className="mr-2">📐</span>
                  Plan Infrastructure
                </button>
              </div>

              {/* Planning Results */}
              <div className="lg:col-span-2">
                {infrastructureResults ? (
                  <div className="space-y-6">
                    {/* Infrastructure Requirements */}
                    <div className="grid md:grid-cols-2 gap-6">
                      <MetricCard
                        icon="🏗️"
                        title="Required Nodes"
                        value={infrastructureResults.requiredNodes}
                        unit="Kubernetes Nodes"
                        subtext={`${infrastructureResults.totalVCpu} vCPU • ${infrastructureResults.totalRam} GB RAM`}
                        isPrimary={true}
                      />
                      <MetricCard
                        icon="💰"
                        title="Est. Monthly Cost"
                        value={`$${infrastructureResults.costEstimate}`}
                        unit="AWS Pricing"
                        subtext={`Based on standard compute rates`}
                      />
                    </div>

                    {/* Capacity Analysis */}
                    <InfoPanel title="📊 Capacity Analysis" type="success">
                      <ResourceGrid resources={[
                        { label: 'Actual TPS', value: infrastructureResults.actualTps.toLocaleString() },
                        { label: 'Actual Users', value: infrastructureResults.actualUsers.toLocaleString() },
                        { label: 'Over-provision', value: `${infrastructureResults.overProvisionPercent}%` },
                        { label: 'Limiting Factor', value: infrastructureResults.limitingFactor }
                      ]} />
                    </InfoPanel>

                    {/* Resource Breakdown */}
                    <InfoPanel title="🔧 Infrastructure Specification" type="info">
                      <div className="space-y-4">
                        <div className="grid md:grid-cols-3 gap-6">
                          <div className="text-center">
                            <div className="text-3xl font-bold text-gray-900">{infrastructureResults.totalVCpu}</div>
                            <div className="text-sm text-gray-600">Total vCPUs</div>
                          </div>
                          <div className="text-center">
                            <div className="text-3xl font-bold text-gray-900">{infrastructureResults.totalRam} GB</div>
                            <div className="text-sm text-gray-600">Total Memory</div>
                          </div>
                          <div className="text-center">
                            <div className="text-3xl font-bold text-gray-900">{infrastructureResults.totalDbConnections}</div>
                            <div className="text-sm text-gray-600">DB Connections</div>
                          </div>
                        </div>
                        <div className="pt-4 border-t">
                          <p className="text-sm text-gray-600">
                            <strong>Deployment Strategy:</strong> Deploy {infrastructureResults.requiredNodes} nodes 
                            with {infrastructureInputs.nodeVCpu} vCPU and {infrastructureInputs.nodeRam} GB RAM each. 
                            This configuration provides {infrastructureResults.overProvisionPercent}% headroom above target requirements 
                            to handle traffic spikes and ensure high availability.
                          </p>
                        </div>
                      </div>
                    </InfoPanel>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
                    <div className="text-6xl mb-4">🎯</div>
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">Ready for Planning</h3>
                    <p className="text-gray-600">Set your target requirements and preferred node configuration to get infrastructure recommendations.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Methodology */}
            <div className="bg-white rounded-xl shadow-sm border p-8">
              <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
                <span className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center mr-3">
                  <span className="text-gray-600 text-sm font-bold">📚</span>
                </span>
                Calculation Methodology
              </h3>
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h4 className="font-bold text-gray-900 mb-3">Resource Calculations</h4>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>• Memory per request: 4MB (Spring Boot standard)</li>
                    <li>• Available RAM: 75% of total (OS overhead)</li>
                    <li>• CPU efficiency: 100 requests/second per core</li>
                    <li>• Thread overhead: 2MB per concurrent thread</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 mb-3">Scaling Assumptions</h4>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>• Load balancer distributes traffic evenly</li>
                    <li>• Database connections are per-node</li>
                    <li>• 20% safety margin for traffic spikes</li>
                    <li>• Linear scaling with proper resource isolation</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EnterpriseKubernetesCalculator;